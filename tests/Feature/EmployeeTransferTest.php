<?php

use App\Models\Employee;
use App\Models\EmployeeTransfer;
use App\Models\Organization;
use App\Models\OrganizationType;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

/**
 * @param  list<string>  $permissions
 */
function transferUser(?Organization $organization, array $permissions = ['hr.view', 'hr.manage']): User
{
    $user = User::find(Employee::factory()->create(['organization_id' => $organization?->id])->id);
    // The employee factory makes every user a super-admin.
    $user->syncRoles([]);
    $user->givePermissionTo($permissions);

    return $user;
}

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    foreach (['hr.view', 'hr.manage'] as $permission) {
        Permission::findOrCreate($permission, 'web');
    }

    $levelOne = OrganizationType::factory()->create(['level' => 1]);
    $this->origin = Organization::factory()->create(['name' => 'Fakultas Teknik', 'organization_type_id' => $levelOne->id]);
    $this->destination = Organization::factory()->create(['name' => 'Fakultas Hukum', 'organization_type_id' => $levelOne->id]);

    $this->originManager = transferUser($this->origin);
    $this->requester = transferUser($this->destination);

    $this->employee = Employee::factory()->create(['organization_id' => $this->origin->id]);
});

test('hr.manage users open the transfer page with their organization as destination', function () {
    Employee::factory()->create(['organization_id' => $this->destination->id]);

    actingAs($this->requester)
        ->get(route('employee-transfers.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('employee-transfers/index')
            ->where('destination.id', $this->destination->id)
            ->where('can.create', true)
            ->where('employees', fn ($employees) => collect($employees)->pluck('organization_id')->doesntContain($this->destination->id)
                && collect($employees)->pluck('id')->contains($this->employee->id)));
});

test('view permissions alone cannot open the transfer page', function () {
    actingAs(transferUser($this->destination, ['hr.view']))
        ->get(route('employee-transfers.index'))
        ->assertForbidden();
});

test('a request moves nothing yet and records both organizations', function () {
    actingAs($this->requester)
        ->post(route('employee-transfers.store'), [
            'employee_id' => $this->employee->id,
            'transfer_date' => '2026-11-01',
            'decree_number' => 'SK/001/UN16/2026',
        ])
        ->assertRedirect(route('employee-transfers.index'));

    $transfer = EmployeeTransfer::sole();

    expect($transfer->original_organization_id)->toBe($this->origin->id)
        ->and($transfer->destination_organization_id)->toBe($this->destination->id)
        ->and($transfer->requested_by)->toBe($this->requester->id)
        ->and($transfer->requested_at)->not->toBeNull()
        ->and($transfer->status)->toBe(EmployeeTransfer::STATUS_PENDING)
        ->and($this->employee->fresh()->organization_id)->toBe($this->origin->id);
});

test('requests are refused for own, unassigned or already requested employees', function () {
    $payload = fn (Employee $employee) => [
        'employee_id' => $employee->id,
        'transfer_date' => '2026-11-01',
        'decree_number' => 'SK/002',
    ];

    actingAs($this->requester)
        ->post(route('employee-transfers.store'), $payload(Employee::factory()->create(['organization_id' => $this->destination->id])))
        ->assertSessionHasErrors('employee_id');

    actingAs($this->requester)
        ->post(route('employee-transfers.store'), $payload(Employee::factory()->create(['organization_id' => null])))
        ->assertSessionHasErrors('employee_id');

    EmployeeTransfer::factory()->create(['employee_id' => $this->employee->id]);

    actingAs($this->requester)
        ->post(route('employee-transfers.store'), $payload($this->employee))
        ->assertSessionHasErrors('employee_id');
});

test('users without an organization cannot request transfers', function () {
    actingAs(transferUser(null))
        ->post(route('employee-transfers.store'), [
            'employee_id' => $this->employee->id,
            'transfer_date' => '2026-11-01',
            'decree_number' => 'SK/003',
        ])
        ->assertForbidden();
});

test('the original organization approves and the employee moves', function () {
    $transfer = EmployeeTransfer::factory()->create([
        'employee_id' => $this->employee->id,
        'destination_organization_id' => $this->destination->id,
        'requested_by' => $this->requester->id,
    ]);

    actingAs($this->originManager)
        ->post(route('employee-transfers.approve', $transfer))
        ->assertRedirect(route('employee-transfers.index'));

    expect($transfer->fresh()->status)->toBe(EmployeeTransfer::STATUS_APPROVED)
        ->and($transfer->fresh()->approved_by)->toBe($this->originManager->id)
        ->and($this->employee->fresh()->organization_id)->toBe($this->destination->id);
});

test('the original organization rejects with a reason and the employee stays', function () {
    $transfer = EmployeeTransfer::factory()->create([
        'employee_id' => $this->employee->id,
        'destination_organization_id' => $this->destination->id,
        'requested_by' => $this->requester->id,
    ]);

    actingAs($this->originManager)
        ->post(route('employee-transfers.reject', $transfer), ['rejected_reason' => ''])
        ->assertSessionHasErrors('rejected_reason');

    actingAs($this->originManager)
        ->post(route('employee-transfers.reject', $transfer), ['rejected_reason' => 'Still needed for accreditation.'])
        ->assertRedirect(route('employee-transfers.index'));

    $transfer->refresh();

    expect($transfer->status)->toBe(EmployeeTransfer::STATUS_REJECTED)
        ->and($transfer->rejected_by)->toBe($this->originManager->id)
        ->and($transfer->rejected_reason)->toBe('Still needed for accreditation.')
        ->and($this->employee->fresh()->organization_id)->toBe($this->origin->id);
});

test('the requester never decides on their own request', function () {
    $transfer = EmployeeTransfer::factory()->create([
        'employee_id' => $this->employee->id,
        'destination_organization_id' => $this->destination->id,
        'requested_by' => $this->requester->id,
    ]);

    actingAs($this->requester)->post(route('employee-transfers.approve', $transfer))->assertForbidden();
    actingAs(transferUser($this->origin, ['hr.view']))
        ->post(route('employee-transfers.approve', $transfer))
        ->assertForbidden();

    expect($transfer->fresh()->status)->toBe(EmployeeTransfer::STATUS_PENDING);
});

test('decided transfers cannot be decided again', function () {
    $transfer = EmployeeTransfer::factory()->rejected()->create([
        'employee_id' => $this->employee->id,
        'destination_organization_id' => $this->destination->id,
    ]);

    actingAs($this->originManager)->post(route('employee-transfers.approve', $transfer))->assertForbidden();

    expect($this->employee->fresh()->organization_id)->toBe($this->origin->id);
});

test('each side sees the request in its own direction', function () {
    $transfer = EmployeeTransfer::factory()->create([
        'employee_id' => $this->employee->id,
        'destination_organization_id' => $this->destination->id,
        'requested_by' => $this->requester->id,
    ]);

    actingAs($this->originManager)
        ->get(route('employee-transfers.index'))
        ->assertInertia(fn ($page) => $page
            ->has('transfers', 1)
            ->where('transfers.0.id', $transfer->id)
            ->where('transfers.0.direction', 'incoming')
            ->where('transfers.0.can.decide', true));

    actingAs($this->requester)
        ->get(route('employee-transfers.index'))
        ->assertInertia(fn ($page) => $page
            ->where('transfers.0.direction', 'outgoing')
            ->where('transfers.0.can.decide', false));

    // Without organization scopes, every hr.manage holder sees every transfer.
    actingAs(transferUser(Organization::factory()->create()))
        ->get(route('employee-transfers.index'))
        ->assertInertia(fn ($page) => $page->has('transfers', 1));
});

test('the employee list links to transfers for hr.manage only', function () {
    actingAs($this->requester)
        ->get(route('employees.index'))
        ->assertInertia(fn ($page) => $page->where('can.transfer', true));

    actingAs(transferUser($this->destination, ['hr.view']))
        ->get(route('employees.index'))
        ->assertInertia(fn ($page) => $page->where('can.transfer', false));
});

test('the requester cancels a pending request and the employee can be requested again', function () {
    $transfer = EmployeeTransfer::factory()->create([
        'employee_id' => $this->employee->id,
        'destination_organization_id' => $this->destination->id,
        'requested_by' => $this->requester->id,
    ]);

    actingAs($this->requester)
        ->get(route('employee-transfers.index'))
        ->assertInertia(fn ($page) => $page->where('transfers.0.can.cancel', true));

    actingAs($this->requester)
        ->post(route('employee-transfers.cancel', $transfer))
        ->assertRedirect(route('employee-transfers.index'));

    expect($transfer->fresh()->status)->toBe(EmployeeTransfer::STATUS_CANCELLED)
        ->and($this->employee->fresh()->organization_id)->toBe($this->origin->id);

    actingAs($this->requester)
        ->post(route('employee-transfers.store'), [
            'employee_id' => $this->employee->id,
            'transfer_date' => '2026-12-01',
            'decree_number' => 'SK/004',
        ])
        ->assertSessionHasNoErrors();
});

test('only the requester can cancel', function () {
    $transfer = EmployeeTransfer::factory()->create([
        'employee_id' => $this->employee->id,
        'destination_organization_id' => $this->destination->id,
        'requested_by' => $this->requester->id,
    ]);

    actingAs($this->originManager)->post(route('employee-transfers.cancel', $transfer))->assertForbidden();
    actingAs(transferUser($this->destination))->post(route('employee-transfers.cancel', $transfer))->assertForbidden();

    actingAs($this->originManager)
        ->get(route('employee-transfers.index'))
        ->assertInertia(fn ($page) => $page->where('transfers.0.can.cancel', false));

    expect($transfer->fresh()->status)->toBe(EmployeeTransfer::STATUS_PENDING);
});

test('decided or cancelled requests cannot be cancelled or decided', function () {
    $approved = EmployeeTransfer::factory()->approved()->create(['requested_by' => $this->requester->id]);
    $cancelled = EmployeeTransfer::factory()->cancelled()->create([
        'employee_id' => $this->employee->id,
        'requested_by' => $this->requester->id,
    ]);

    actingAs($this->requester)->post(route('employee-transfers.cancel', $approved))->assertForbidden();
    actingAs($this->originManager)->post(route('employee-transfers.approve', $cancelled))->assertForbidden();

    expect($this->employee->fresh()->organization_id)->toBe($this->origin->id);
});

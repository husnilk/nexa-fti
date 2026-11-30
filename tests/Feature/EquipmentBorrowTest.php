<?php

use App\Models\Employee;
use App\Models\Equipment;
use App\Models\EquipmentUsage;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    $this->user = User::factory()->create();
    Employee::factory()->create(['id' => $this->user->id]);

    Permission::findOrCreate('equipment.borrow', 'web');
    Permission::findOrCreate('equipment.manage', 'web');

    $this->user->givePermissionTo('equipment.borrow');
});

test('user with equipment.borrow can view their own loan requests', function () {
    $equipment = Equipment::factory()->create(['status' => 'available']);
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $this->user->id,
        'equipment_id' => $equipment->id,
        'status' => 'requested',
    ]);

    $this->actingAs($this->user)
        ->get(route('equipment-usages.index'))
        ->assertSuccessful()
        ->assertSee($usage->purpose);
});

test('user without equipment.borrow cannot view loan requests', function () {
    $this->user->revokePermissionTo('equipment.borrow');

    $this->actingAs($this->user)
        ->get(route('equipment-usages.index'))
        ->assertForbidden();
});

test('user with equipment.borrow can access create form', function () {
    $this->actingAs($this->user)
        ->get(route('equipment-usages.create'))
        ->assertRedirect(route('equipment-usages.index', ['create' => 1]));
});

test('user with equipment.borrow can submit a loan request', function () {
    $this->withoutExceptionHandling();
    $equipment = Equipment::factory()->create(['status' => 'available']);

    $data = [
        'equipment_id' => $equipment->id,
        'planned_start_date' => now()->addDay()->format('Y-m-d H:i:s'),
        'planned_return_date' => now()->addDays(3)->format('Y-m-d H:i:s'),
        'purpose' => 'Need for research project',
    ];

    $this->actingAs($this->user)
        ->from(route('equipment-usages.index'))
        ->postJson(route('equipment-usages.store'), $data)
        ->assertRedirect(route('equipment-usages.index'));

    $this->assertDatabaseHas('equipment_usages', [
        'equipment_id' => $equipment->id,
        'borrower_id' => $this->user->id,
        'purpose' => 'Need for research project',
        'status' => 'requested',
    ]);
});

test('user without equipment.borrow cannot submit a loan request', function () {
    $this->user->revokePermissionTo('equipment.borrow');
    $equipment = Equipment::factory()->create(['status' => 'available']);

    $data = [
        'equipment_id' => $equipment->id,
        'planned_start_date' => now()->addDay()->format('Y-m-d H:i:s'),
        'planned_return_date' => now()->addDays(3)->format('Y-m-d H:i:s'),
        'purpose' => 'Need for research project',
    ];

    $this->actingAs($this->user)
        ->postJson(route('equipment-usages.store'), $data)
        ->assertForbidden();
});

test('user can only see their own loan requests', function () {
    $otherUser = User::factory()->create();
    $equipment = Equipment::factory()->create(['status' => 'available']);

    $myUsage = EquipmentUsage::factory()->create([
        'borrower_id' => $this->user->id,
        'equipment_id' => $equipment->id,
        'purpose' => 'My own request',
    ]);

    $otherUsage = EquipmentUsage::factory()->create([
        'borrower_id' => $otherUser->id,
        'equipment_id' => $equipment->id,
        'purpose' => 'Other users request',
    ]);

    $this->actingAs($this->user)
        ->get(route('equipment-usages.index'))
        ->assertSuccessful()
        ->assertSee($myUsage->purpose)
        ->assertDontSee($otherUsage->purpose);
});

test('admin with equipment.manage can see all loan requests', function () {
    $this->user->givePermissionTo('equipment.manage');

    $otherUser = User::factory()->create();
    $equipment = Equipment::factory()->create(['status' => 'available']);

    $otherUsage = EquipmentUsage::factory()->create([
        'borrower_id' => $otherUser->id,
        'equipment_id' => $equipment->id,
        'purpose' => 'Other users purpose',
    ]);

    $this->actingAs($this->user)
        ->get(route('equipment-usages.index'))
        ->assertSuccessful()
        ->assertSee($otherUsage->purpose);
});

test('user can delete their own pending loan request', function () {
    $equipment = Equipment::factory()->create(['status' => 'available']);
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $this->user->id,
        'equipment_id' => $equipment->id,
        'status' => 'requested',
    ]);

    $this->actingAs($this->user)
        ->deleteJson(route('equipment-usages.destroy', $usage->id))
        ->assertRedirect(route('equipment-usages.index'));

    $this->assertDatabaseMissing('equipment_usages', ['id' => $usage->id]);
});

test('user cannot delete another users loan request', function () {
    $otherUser = User::factory()->create();
    $equipment = Equipment::factory()->create(['status' => 'available']);
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $otherUser->id,
        'equipment_id' => $equipment->id,
        'status' => 'requested',
    ]);

    $this->actingAs($this->user)
        ->deleteJson(route('equipment-usages.destroy', $usage->id))
        ->assertForbidden();
});

test('user can view their own loan request detail', function () {
    $equipment = Equipment::factory()->create(['status' => 'available']);
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $this->user->id,
        'equipment_id' => $equipment->id,
        'status' => 'requested',
    ]);

    $this->actingAs($this->user)
        ->get(route('equipment-usages.show', $usage->id))
        ->assertSuccessful();
});

test('user cannot view another users loan request', function () {
    $otherUser = User::factory()->create();
    $equipment = Equipment::factory()->create(['status' => 'available']);
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $otherUser->id,
        'equipment_id' => $equipment->id,
        'status' => 'requested',
    ]);

    $this->actingAs($this->user)
        ->get(route('equipment-usages.show', $usage->id))
        ->assertForbidden();
});

/**
 * An equipment manager with an employee record, who is not a super-admin.
 */
function equipmentManager(): User
{
    $manager = User::factory()->create();
    Employee::factory()->create(['id' => $manager->id]);
    $manager->givePermissionTo('equipment.manage');

    return $manager;
}

test('the loan list filters by status and search and counts loans', function () {
    $this->travelTo('2026-11-30 08:00');
    $manager = equipmentManager();
    $projector = Equipment::factory()->create(['equipment_number' => 'PRJ-001']);
    $camera = Equipment::factory()->create(['equipment_number' => 'CAM-001']);

    EquipmentUsage::factory()->create(['equipment_id' => $projector->id, 'status' => 'requested']);
    EquipmentUsage::factory()->create(['equipment_id' => $projector->id, 'status' => 'approved', 'planned_return_date' => '2026-11-20 17:00:00']);
    EquipmentUsage::factory()->create(['equipment_id' => $camera->id, 'status' => 'approved', 'planned_return_date' => '2026-12-20 17:00:00']);
    EquipmentUsage::factory()->create(['equipment_id' => $camera->id, 'status' => 'returned']);

    $this->actingAs($manager)
        ->get(route('equipment-usages.index', ['status' => 'approved', 'search' => 'PRJ']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/usages/index')
            ->has('usages.data', 1)
            ->where('usages.data.0.equipment.equipment_number', 'PRJ-001')
            ->where('usages.data.0.is_overdue', true)
            ->where('usages.data.0.can.return', true)
            ->where('summary.requested', 1)
            ->where('summary.on_loan', 2)
            ->where('summary.overdue', 1)
            ->where('summary.returned', 1)
            ->where('canSeeAll', true));
});

test('a loan cannot be requested for equipment that is not available, or twice', function () {
    $inUse = Equipment::factory()->create(['status' => 'in_use']);
    $available = Equipment::factory()->create(['status' => 'available']);
    $dates = [
        'planned_start_date' => '2026-12-01 09:00',
        'planned_return_date' => '2026-12-03 09:00',
    ];

    $this->actingAs($this->user)
        ->post(route('equipment-usages.store'), ['equipment_id' => $inUse->id, ...$dates])
        ->assertSessionHasErrors('equipment_id');

    $this->actingAs($this->user)
        ->post(route('equipment-usages.store'), ['equipment_id' => $available->id, ...$dates])
        ->assertSessionHasNoErrors();

    $this->actingAs($this->user)
        ->post(route('equipment-usages.store'), ['equipment_id' => $available->id, ...$dates])
        ->assertSessionHasErrors('equipment_id');

    expect(EquipmentUsage::count())->toBe(1);
});

test('approving a loan hands the equipment over and records who decided', function () {
    $manager = equipmentManager();
    $equipment = Equipment::factory()->create(['status' => 'available']);
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $this->user->id,
        'equipment_id' => $equipment->id,
        'status' => 'requested',
        'approved_by' => null,
    ]);

    $this->actingAs($manager)
        ->post(route('equipment-usages.approve', $usage), ['notes' => 'Collect it at the lab'])
        ->assertRedirect();

    expect($usage->refresh())
        ->status->toBe('approved')
        ->approved_by->toBe($manager->id)
        ->and($equipment->refresh()->status)->toBe('in_use');

    $this->assertDatabaseHas('equipment_usage_approvals', [
        'equipment_usage_id' => $usage->id,
        'approver_id' => $manager->id,
        'status' => 'approved',
        'notes' => 'Collect it at the lab',
    ]);

    // A decided loan cannot be decided again.
    $this->actingAs($manager)
        ->post(route('equipment-usages.reject', $usage), ['notes' => 'Changed my mind'])
        ->assertRedirect();

    expect($usage->refresh()->status)->toBe('approved')
        ->and($usage->equipmentUsageApprovals()->count())->toBe(1);
});

test('a loan is not approved while its equipment is with someone else', function () {
    $manager = equipmentManager();
    $equipment = Equipment::factory()->create(['status' => 'in_use']);
    $usage = EquipmentUsage::factory()->create([
        'equipment_id' => $equipment->id,
        'status' => 'requested',
    ]);

    $this->actingAs($manager)
        ->post(route('equipment-usages.approve', $usage))
        ->assertRedirect();

    expect($usage->refresh()->status)->toBe('requested');
});

test('rejecting a loan needs a reason and leaves the equipment available', function () {
    $manager = equipmentManager();
    $equipment = Equipment::factory()->create(['status' => 'available']);
    $usage = EquipmentUsage::factory()->create([
        'equipment_id' => $equipment->id,
        'status' => 'requested',
    ]);

    $this->actingAs($manager)
        ->post(route('equipment-usages.reject', $usage), ['notes' => ''])
        ->assertSessionHasErrors('notes');

    $this->actingAs($manager)
        ->post(route('equipment-usages.reject', $usage), ['notes' => 'Reserved for an exam'])
        ->assertSessionHasNoErrors();

    expect($usage->refresh()->status)->toBe('rejected')
        ->and($equipment->refresh()->status)->toBe('available');

    $this->assertDatabaseHas('equipment_usage_approvals', [
        'equipment_usage_id' => $usage->id,
        'status' => 'rejected',
        'notes' => 'Reserved for an exam',
    ]);
});

test('a manager without an employee record cannot decide a loan', function () {
    $manager = User::factory()->create();
    $manager->givePermissionTo('equipment.manage');
    $usage = EquipmentUsage::factory()->create([
        'equipment_id' => Equipment::factory()->create(['status' => 'available'])->id,
        'status' => 'requested',
    ]);

    $this->actingAs($manager)
        ->post(route('equipment-usages.approve', $usage))
        ->assertRedirect();

    expect($usage->refresh()->status)->toBe('requested');
});

test('a borrower cannot approve a loan', function () {
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $this->user->id,
        'status' => 'requested',
    ]);

    $this->actingAs($this->user)
        ->post(route('equipment-usages.approve', $usage))
        ->assertForbidden();
});

test('a borrower can return their loan, which frees the equipment', function () {
    $equipment = Equipment::factory()->create(['status' => 'in_use']);
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $this->user->id,
        'equipment_id' => $equipment->id,
        'status' => 'approved',
        'actual_return_date' => null,
    ]);

    $this->actingAs($this->user)
        ->post(route('equipment-usages.return', $usage))
        ->assertRedirect();

    expect($usage->refresh())
        ->status->toBe('returned')
        ->actual_return_date->not->toBeNull()
        ->and($equipment->refresh()->status)->toBe('available');
});

test('a loan on loan cannot be deleted, and a decided one is deleted with its history', function () {
    $manager = equipmentManager();
    $onLoan = EquipmentUsage::factory()->create(['status' => 'approved']);
    $rejected = EquipmentUsage::factory()->create(['status' => 'rejected']);
    $rejected->equipmentUsageApprovals()->create([
        'approver_id' => $manager->id,
        'level' => 1,
        'status' => 'rejected',
        'notes' => 'Not available',
        'approved_at' => now(),
    ]);

    $this->actingAs($manager)
        ->delete(route('equipment-usages.destroy', $onLoan))
        ->assertRedirect();

    $this->actingAs($manager)
        ->delete(route('equipment-usages.destroy', $rejected))
        ->assertRedirect(route('equipment-usages.index'));

    $this->assertDatabaseHas('equipment_usages', ['id' => $onLoan->id]);
    $this->assertDatabaseMissing('equipment_usages', ['id' => $rejected->id]);
    $this->assertDatabaseCount('equipment_usage_approvals', 0);
});

test('only a waiting loan request can be edited', function () {
    $equipment = Equipment::factory()->create(['status' => 'available']);
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $this->user->id,
        'equipment_id' => $equipment->id,
        'status' => 'requested',
        'purpose' => 'Old purpose',
    ]);
    $payload = [
        'equipment_id' => $equipment->id,
        'planned_start_date' => '2026-12-01 09:00',
        'planned_return_date' => '2026-12-03 09:00',
        'purpose' => 'New purpose',
    ];

    $this->actingAs($this->user)
        ->put(route('equipment-usages.update', $usage), $payload)
        ->assertSessionHasNoErrors();

    expect($usage->refresh()->purpose)->toBe('New purpose');

    $usage->update(['status' => 'approved']);

    $this->actingAs($this->user)
        ->put(route('equipment-usages.update', $usage), [...$payload, 'purpose' => 'Too late'])
        ->assertForbidden();

    expect($usage->refresh()->purpose)->toBe('New purpose');
});

test('the loan page shows the decision history and what the viewer may do', function () {
    $manager = equipmentManager();
    $usage = EquipmentUsage::factory()->create([
        'borrower_id' => $this->user->id,
        'equipment_id' => Equipment::factory()->create(['status' => 'in_use'])->id,
        'status' => 'approved',
        'approved_by' => $manager->id,
    ]);
    $usage->equipmentUsageApprovals()->create([
        'approver_id' => $manager->id,
        'level' => 1,
        'status' => 'approved',
        'approved_at' => now(),
    ]);

    $this->actingAs($this->user)
        ->get(route('equipment-usages.show', $usage))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/usages/show')
            ->has('usage.equipment_usage_approvals', 1)
            ->where('usage.equipment_usage_approvals.0.approver.id', $manager->id)
            ->where('usage.approved_by.id', $manager->id)
            ->where('usage.can.decide', false)
            ->where('usage.can.return', true)
            ->where('usage.can.delete', false));
});

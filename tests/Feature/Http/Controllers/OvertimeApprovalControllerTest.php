<?php

use App\Actions\AssignOvertimeApprovers;
use App\Models\Employee;
use App\Models\OvertimeRequest;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\PermissionRegistrar;

uses(RefreshDatabase::class);

/**
 * An employee whose own user account holds only the given permissions;
 * EmployeeFactory makes its throwaway user a super-admin, not this one.
 *
 * @param  list<string>  $permissions
 */
function overtimeEmployee(array $permissions = ['personal.view'], ?Employee $supervisor = null, string $name = ''): Employee
{
    $user = User::factory()->create();
    $user->givePermissionTo($permissions);

    return Employee::factory()->create(array_filter([
        'id' => $user->id,
        'supervisor_id' => $supervisor?->id,
        'name' => $name,
    ]));
}

/** A pending request by the requester with its approval route assigned. */
function submittedOvertime(Employee $requester, array $attributes = []): OvertimeRequest
{
    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $requester->id,
        'status' => 'pending',
        ...$attributes,
    ]);

    app(AssignOvertimeApprovers::class)->handle($overtimeRequest, $requester);

    return $overtimeRequest;
}

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    foreach (['personal.view', 'personal.manage', 'overtime.approval'] as $permission) {
        Permission::findOrCreate($permission, 'web');
    }

    $this->dean = overtimeEmployee(['personal.view', 'overtime.approval']);
    $this->supervisor = overtimeEmployee(['personal.view'], $this->dean);
    $this->requester = overtimeEmployee(['personal.manage'], $this->supervisor, 'Siti Rahmawati');
});

test('guest cannot access overtime approvals', function () {
    $this->get(route('overtime-approvals.index'))
        ->assertRedirect(route('login'));
});

test('the approvals menu needs personal.view, personal.manage or overtime.approval', function () {
    $outsider = User::factory()->create();
    Employee::factory()->create(['id' => $outsider->id]);

    $this->actingAs($outsider)->get(route('overtime-approvals.index'))->assertForbidden();

    foreach (['personal.view', 'personal.manage', 'overtime.approval'] as $permission) {
        $this->actingAs(User::find(overtimeEmployee([$permission])->id))
            ->get(route('overtime-approvals.index'))
            ->assertSuccessful();
    }
});

test('a user without an employee profile gets forbidden', function () {
    $userWithoutEmployee = User::factory()->create();
    $userWithoutEmployee->givePermissionTo('personal.view');

    $this->actingAs($userWithoutEmployee)
        ->get(route('overtime-approvals.index'))
        ->assertForbidden();
});

test('the supervisor approves first, then the supervisor above approves it finally', function () {
    $overtimeRequest = submittedOvertime($this->requester);

    $this->actingAs(User::find($this->dean->id))
        ->post(route('overtime-approvals.approve', $overtimeRequest))
        ->assertForbidden();

    $this->actingAs(User::find($this->supervisor->id))
        ->post(route('overtime-approvals.approve', $overtimeRequest), ['notes' => 'Needed for the migration'])
        ->assertSessionHasNoErrors();

    expect($overtimeRequest->refresh()->status)->toBe('pending');

    $this->actingAs(User::find($this->dean->id))
        ->post(route('overtime-approvals.approve', $overtimeRequest))
        ->assertSessionHasNoErrors();

    $overtimeRequest->refresh();

    expect($overtimeRequest->status)->toBe('approved')
        ->and($overtimeRequest->approved_by)->toBe($this->dean->id)
        ->and($overtimeRequest->approvalLogs->map->only(['approver_id', 'level', 'status', 'notes'])->all())->toBe([
            ['approver_id' => $this->supervisor->id, 'level' => 1, 'status' => 'approved', 'notes' => 'Needed for the migration'],
            ['approver_id' => $this->dean->id, 'level' => 2, 'status' => 'approved', 'notes' => null],
        ]);
});

test('rejecting at level 1 needs a reason and ends the request', function () {
    $overtimeRequest = submittedOvertime($this->requester);
    $supervisorUser = User::find($this->supervisor->id);

    $this->actingAs($supervisorUser)
        ->post(route('overtime-approvals.reject', $overtimeRequest), ['notes' => ''])
        ->assertSessionHasErrors('notes');

    $this->actingAs($supervisorUser)
        ->post(route('overtime-approvals.reject', $overtimeRequest), ['notes' => 'No budget'])
        ->assertSessionHasNoErrors();

    expect($overtimeRequest->refresh()->status)->toBe('rejected');

    $this->actingAs(User::find($this->dean->id))
        ->post(route('overtime-approvals.approve', $overtimeRequest));

    expect($overtimeRequest->refresh()->status)->toBe('rejected')
        ->and($overtimeRequest->approvalLogs()->where('level', 2)->value('status'))->toBe('pending');
});

test('a supervisor who holds overtime approval authority is approved automatically', function () {
    User::find($this->supervisor->id)->givePermissionTo('overtime.approval');

    $overtimeRequest = submittedOvertime($this->requester);
    $levelOne = $overtimeRequest->approvalLogs()->where('level', 1)->first();

    expect($levelOne->status)->toBe('approved')
        ->and($levelOne->is_automatic)->toBeTrue()
        ->and($levelOne->action_date)->not->toBeNull();

    $this->actingAs(User::find($this->dean->id))
        ->post(route('overtime-approvals.approve', $overtimeRequest))
        ->assertSessionHasNoErrors();

    expect($overtimeRequest->refresh()->status)->toBe('approved');
});

test('the final approver is the nearest supervisor above who holds overtime approval authority', function () {
    $rector = overtimeEmployee(['overtime.approval']);
    $viceDean = overtimeEmployee(['personal.view'], $rector);
    $headOfUnit = overtimeEmployee(['personal.view'], $viceDean);
    $staff = overtimeEmployee(['personal.manage'], $headOfUnit);

    $overtimeRequest = submittedOvertime($staff);

    expect($overtimeRequest->approvalLogs()->pluck('approver_id', 'level')->all())
        ->toBe([1 => $headOfUnit->id, 2 => $rector->id]);
});

test('a supervisor with authority and no one above is the only approver', function () {
    $dean = overtimeEmployee(['overtime.approval']);
    $staff = overtimeEmployee(['personal.manage'], $dean);

    $overtimeRequest = submittedOvertime($staff);

    expect($overtimeRequest->approvalLogs()->get(['level', 'status', 'is_automatic'])->toArray())
        ->toBe([['level' => 1, 'status' => 'pending', 'is_automatic' => false]]);

    $this->actingAs(User::find($dean->id))
        ->post(route('overtime-approvals.approve', $overtimeRequest))
        ->assertSessionHasNoErrors();

    expect($overtimeRequest->refresh()->status)->toBe('approved');
});

test('there is no approval route without a supervisor or anyone with authority above', function () {
    $approvers = app(AssignOvertimeApprovers::class);
    $headOfUnit = overtimeEmployee(['personal.view']);

    expect($approvers->route(overtimeEmployee())['error'])->not->toBeNull()
        ->and($approvers->route(overtimeEmployee(['personal.view'], $headOfUnit))['error'])->not->toBeNull();
});

test('approvers see only the requests assigned to them, by default those waiting on them', function () {
    $waiting = submittedOvertime($this->requester, ['title' => 'Server migration']);
    $decided = submittedOvertime($this->requester, ['title' => 'Exam grading']);
    $decided->approvalLogs()->where('level', 1)->update(['status' => 'approved', 'action_date' => now()]);
    OvertimeRequest::factory()->create(['status' => 'pending']);

    $this->actingAs(User::find($this->supervisor->id))
        ->get(route('overtime-approvals.index'))
        ->assertInertia(fn ($page) => $page
            ->component('overtime-approvals/index')
            ->has('overtimeRequests.data', 1)
            ->where('overtimeRequests.data.0.id', $waiting->id)
            ->where('overtimeRequests.data.0.can_decide', true)
            ->where('summary.pending', 1)
            ->where('filters.status', 'pending'));

    $this->actingAs(User::find($this->supervisor->id))
        ->get(route('overtime-approvals.index', ['status' => 'all']))
        ->assertInertia(fn ($page) => $page->has('overtimeRequests.data', 2));

    $this->actingAs(User::find($this->dean->id))
        ->get(route('overtime-approvals.index'))
        ->assertInertia(fn ($page) => $page
            ->has('overtimeRequests.data', 1)
            ->where('overtimeRequests.data.0.id', $decided->id));
});

test('index can be searched by requester name', function () {
    $match = submittedOvertime($this->requester);
    submittedOvertime(overtimeEmployee(['personal.manage'], $this->supervisor, 'Budi Santoso'));

    $this->actingAs(User::find($this->supervisor->id))
        ->get(route('overtime-approvals.index', ['search' => 'Rahmawati']))
        ->assertInertia(fn ($page) => $page
            ->has('overtimeRequests.data', 1)
            ->where('overtimeRequests.data.0.id', $match->id));
});

test('only approvers on the route can open a request, and only the current one may decide', function () {
    $overtimeRequest = submittedOvertime($this->requester);

    $this->actingAs(User::find(overtimeEmployee()->id))
        ->get(route('overtime-approvals.show', $overtimeRequest))
        ->assertForbidden();

    $this->actingAs(User::find($this->supervisor->id))
        ->get(route('overtime-approvals.show', $overtimeRequest))
        ->assertInertia(fn ($page) => $page
            ->component('overtime-approvals/show')
            ->where('canDecide', true)
            ->has('overtimeRequest.approval_logs', 2));

    $this->actingAs(User::find($this->dean->id))
        ->get(route('overtime-approvals.show', $overtimeRequest))
        ->assertInertia(fn ($page) => $page->where('canDecide', false));
});

<?php

use App\Models\Employee;
use App\Models\OvertimeRequest;
use App\Models\OvertimeRequestMember;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
    Permission::findOrCreate('overtime.view', 'web');
    Permission::findOrCreate('overtime.manage', 'web');
    Permission::findOrCreate('overtime.approval', 'web');

    // The manager has an employee profile so they can approve; EmployeeFactory
    // makes its own throwaway user a super-admin, not this one.
    $this->manager = User::factory()->create();
    $this->managerEmployee = Employee::factory()->create(['id' => $this->manager->id]);
    $this->manager->givePermissionTo(['overtime.view', 'overtime.manage']);
});

test('the overtime pages need overtime.view and the actions overtime.manage', function () {
    $viewer = User::factory()->create();
    $viewer->givePermissionTo('overtime.view');
    $overtimeRequest = OvertimeRequest::factory()->pending()->create();

    actingAs(User::factory()->create())->get(route('overtime-requests.index'))->assertForbidden();
    actingAs($viewer)->get(route('overtime-requests.index'))->assertOk();
    actingAs($viewer)->delete(route('overtime-requests.destroy', $overtimeRequest))->assertForbidden();
});

test('lists requests filtered by search and status, with counts and the form options', function () {
    OvertimeRequest::factory()->pending()->create(['title' => 'Server migration weekend']);
    OvertimeRequest::factory()->pending()->create(['title' => 'Exam grading']);
    OvertimeRequest::factory()->create(['title' => 'Server patching', 'status' => 'approved']);

    actingAs($this->manager)
        ->get(route('overtime-requests.index', ['search' => 'Server', 'status' => 'pending']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('overtime-requests/index')
            ->has('overtimeRequests.data', 1)
            ->where('overtimeRequests.data.0.title', 'Server migration weekend')
            ->where('summary.pending', 2)
            ->where('summary.approved', 1)
            ->has('employees')
            ->where('filters.status', 'pending'));
});

test('stores a request with its members and its approval route, and returns to the list', function () {
    $dean = Employee::factory()->create();
    User::find($dean->id)->givePermissionTo('overtime.approval');
    $supervisor = Employee::factory()->create(['supervisor_id' => $dean->id]);
    $requester = Employee::factory()->create(['supervisor_id' => $supervisor->id]);
    $member = Employee::factory()->create();

    actingAs($this->manager)
        ->from(route('overtime-requests.index'))
        ->post(route('overtime-requests.store'), [
            'request_number' => 'OT-20261130-0001',
            'title' => 'Server migration weekend',
            'description' => null,
            'request_date' => '2026-12-05',
            'planned_start_time' => '2026-12-05T17:00',
            'planned_end_time' => '2026-12-05T21:00',
            'submitted_by' => $requester->id,
            'members' => [
                ['employee_id' => $member->id, 'role' => 'Operator', 'job_desc' => null, 'planned_hours' => 4],
            ],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('overtime-requests.index'));

    $overtimeRequest = OvertimeRequest::firstWhere('request_number', 'OT-20261130-0001');

    expect($overtimeRequest->status)->toBe('pending')
        ->and($overtimeRequest->submitted_by)->toBe($requester->id)
        ->and($overtimeRequest->members()->pluck('employee_id')->all())->toBe([$member->id])
        ->and($overtimeRequest->approvalLogs()->get(['approver_id', 'level', 'status'])->toArray())->toBe([
            ['approver_id' => $supervisor->id, 'level' => 1, 'status' => 'pending'],
            ['approver_id' => $dean->id, 'level' => 2, 'status' => 'pending'],
        ]);
});

test('does not store a request for an employee without a supervisor', function () {
    $requester = Employee::factory()->create();

    actingAs($this->manager)
        ->post(route('overtime-requests.store'), [
            'request_number' => 'OT-20261130-0002',
            'title' => 'Server migration weekend',
            'request_date' => '2026-12-05',
            'planned_start_time' => '2026-12-05T17:00',
            'planned_end_time' => '2026-12-05T21:00',
            'submitted_by' => $requester->id,
            'members' => [
                ['employee_id' => $requester->id, 'planned_hours' => 4],
            ],
        ])
        ->assertSessionHasErrors('submitted_by');

    expect(OvertimeRequest::count())->toBe(0);
});

test('applies the overtime schedule rules to requests HR submits', function () {
    $dean = Employee::factory()->create();
    User::find($dean->id)->givePermissionTo('overtime.approval');
    $requester = Employee::factory()->create(['supervisor_id' => Employee::factory()->create(['supervisor_id' => $dean->id])->id]);

    actingAs($this->manager)
        ->post(route('overtime-requests.store'), [
            'request_number' => 'OT-20261130-0003',
            'title' => 'Server migration',
            'request_date' => '2026-12-03',
            'planned_start_time' => '2026-12-03T14:00',
            'planned_end_time' => '2026-12-03T20:00',
            'submitted_by' => $requester->id,
            'members' => [
                ['employee_id' => $requester->id, 'planned_hours' => 6],
            ],
        ])
        ->assertSessionHasErrors(['planned_start_time', 'planned_end_time']);

    expect(OvertimeRequest::count())->toBe(0);
});

test('rejects a request without members or with the end before the start', function () {
    actingAs($this->manager)
        ->from(route('overtime-requests.index'))
        ->post(route('overtime-requests.store'), [
            'request_number' => 'OT-1',
            'title' => 'Late work',
            'request_date' => '2026-12-05',
            'planned_start_time' => '2026-12-05T21:00',
            'planned_end_time' => '2026-12-05T17:00',
            'submitted_by' => $this->managerEmployee->id,
            'members' => [],
        ])
        ->assertSessionHasErrors(['members', 'planned_end_time']);

    expect(OvertimeRequest::count())->toBe(0);
});

test('shows a request with its members and approval log', function () {
    $overtimeRequest = OvertimeRequest::factory()->pending()->create();
    OvertimeRequestMember::factory()->create(['overtime_request_id' => $overtimeRequest->id]);

    actingAs($this->manager)
        ->get(route('overtime-requests.show', $overtimeRequest))
        ->assertInertia(fn (Assert $page) => $page
            ->component('overtime-requests/show')
            ->has('overtimeRequest.members', 1)
            ->has('overtimeRequest.approval_logs', 0));
});

test('HR can no longer approve or reject a request directly', function () {
    $overtimeRequest = OvertimeRequest::factory()->pending()->create();

    actingAs($this->manager)->post("/overtime-requests/{$overtimeRequest->id}/approve")->assertNotFound();
    actingAs($this->manager)->post("/overtime-requests/{$overtimeRequest->id}/reject", ['notes' => 'No'])->assertNotFound();

    expect($overtimeRequest->refresh()->status)->toBe('pending');
});

test('deletes a request together with its members', function () {
    $overtimeRequest = OvertimeRequest::factory()->create();
    OvertimeRequestMember::factory()->create(['overtime_request_id' => $overtimeRequest->id]);

    actingAs($this->manager)
        ->delete(route('overtime-requests.destroy', $overtimeRequest))
        ->assertRedirect(route('overtime-requests.index'));

    expect(OvertimeRequest::find($overtimeRequest->id))->toBeNull()
        ->and(OvertimeRequestMember::where('overtime_request_id', $overtimeRequest->id)->exists())->toBeFalse();
});

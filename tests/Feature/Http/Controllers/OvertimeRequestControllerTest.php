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
    actingAs($viewer)->post(route('overtime-requests.approve', $overtimeRequest))->assertForbidden();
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

test('stores a request with its members and returns to the list', function () {
    $requester = Employee::factory()->create();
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
        ->and($overtimeRequest->members()->pluck('employee_id')->all())->toBe([$member->id]);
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

test('approving records the signed-in employee as the approver', function () {
    $overtimeRequest = OvertimeRequest::factory()->pending()->create();

    actingAs($this->manager)
        ->from(route('overtime-requests.show', $overtimeRequest))
        ->post(route('overtime-requests.approve', $overtimeRequest), ['notes' => 'Go ahead'])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('overtime-requests.show', $overtimeRequest));

    $overtimeRequest->refresh();

    expect($overtimeRequest->status)->toBe('approved')
        ->and($overtimeRequest->approved_by)->toBe($this->managerEmployee->id)
        ->and($overtimeRequest->approvalLogs()->first()->only(['approver_id', 'status', 'notes']))
        ->toBe(['approver_id' => $this->managerEmployee->id, 'status' => 'approved', 'notes' => 'Go ahead']);
});

test('rejecting needs notes and records the signed-in employee', function () {
    $overtimeRequest = OvertimeRequest::factory()->pending()->create();

    actingAs($this->manager)
        ->post(route('overtime-requests.reject', $overtimeRequest), ['notes' => ''])
        ->assertSessionHasErrors('notes');

    actingAs($this->manager)
        ->post(route('overtime-requests.reject', $overtimeRequest), ['notes' => 'No budget'])
        ->assertSessionHasNoErrors();

    expect($overtimeRequest->refresh()->status)->toBe('rejected')
        ->and($overtimeRequest->approvalLogs()->value('approver_id'))->toBe($this->managerEmployee->id);
});

test('does not decide a request that is not pending or without an employee profile', function () {
    $approved = OvertimeRequest::factory()->create(['status' => 'approved']);
    $pending = OvertimeRequest::factory()->pending()->create();
    $managerWithoutProfile = User::factory()->create();
    $managerWithoutProfile->givePermissionTo(['overtime.view', 'overtime.manage']);

    actingAs($this->manager)->post(route('overtime-requests.reject', $approved), ['notes' => 'Too late']);
    actingAs($managerWithoutProfile)->post(route('overtime-requests.approve', $pending));

    expect($approved->refresh()->status)->toBe('approved')
        ->and($pending->refresh()->status)->toBe('pending')
        ->and($approved->approvalLogs()->count() + $pending->approvalLogs()->count())->toBe(0);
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

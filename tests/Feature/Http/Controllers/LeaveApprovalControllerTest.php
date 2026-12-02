<?php

namespace Tests\Feature\Http\Controllers;

use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);

    // Create an employee and associate it with a user
    $this->employee = Employee::factory()->create();
    $this->user = User::find($this->employee->id);

    Permission::findOrCreate('leave.approval', 'web');
    $this->user->givePermissionTo('leave.approval');

    $this->requester = Employee::factory()->create();
    $this->leaveType = LeaveType::factory()->create();
});

test('guest users cannot access approvals index', function () {
    $response = $this->get(route('leave-approvals.index'));
    $response->assertRedirect(route('login'));
});

test('users without leave.approval permission cannot access approvals index', function () {
    $nonApproverEmployee = Employee::factory()->create();
    $nonApproverUser = User::find($nonApproverEmployee->id);

    $response = $this->actingAs($nonApproverUser)->get(route('leave-approvals.index'));
    $response->assertStatus(403);
});

test('users with leave.approval permission can access approvals index and see assigned requests', function () {
    // Leave request where user is approver
    $assignedRequest = LeaveRequest::create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $this->leaveType->id,
        'start_date' => now()->addDay(),
        'end_date' => now()->addDays(3),
        'total_days' => 3,
        'reason' => 'Vacation',
        'status' => 'pending',
    ]);
    $assignedRequest->leaveApprovals()->create([
        'approver_id' => $this->employee->id,
        'level' => 1,
        'status' => 'pending',
    ]);

    // Leave request where user is NOT approver
    $anotherApprover = Employee::factory()->create();
    $unassignedRequest = LeaveRequest::create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $this->leaveType->id,
        'start_date' => now()->addDay(),
        'end_date' => now()->addDays(3),
        'total_days' => 3,
        'reason' => 'Sick',
        'status' => 'pending',
    ]);
    $unassignedRequest->leaveApprovals()->create([
        'approver_id' => $anotherApprover->id,
        'level' => 1,
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->user)->get(route('leave-approvals.index'));
    $response->assertOk();

    $response->assertInertia(function ($page) use ($assignedRequest, $unassignedRequest) {
        $requests = $page->toArray()['props']['leaveRequests']['data'];
        $ids = collect($requests)->pluck('id')->all();
        expect($ids)->toContain($assignedRequest->id);
        expect($ids)->not->toContain($unassignedRequest->id);
    });
});

test('users can view detail of a leave request they are assigned to', function () {
    $leaveRequest = LeaveRequest::create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $this->leaveType->id,
        'start_date' => now()->addDay(),
        'end_date' => now()->addDays(3),
        'total_days' => 3,
        'reason' => 'Vacation',
        'status' => 'pending',
    ]);
    $leaveRequest->leaveApprovals()->create([
        'approver_id' => $this->employee->id,
        'level' => 1,
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->user)->get(route('leave-approvals.show', $leaveRequest));
    $response->assertOk();
    $response->assertInertia(fn ($page) => $page->component('leave-approvals/show'));
});

test('users cannot view detail of a leave request they are not assigned to', function () {
    $anotherApprover = Employee::factory()->create();
    $leaveRequest = LeaveRequest::create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $this->leaveType->id,
        'start_date' => now()->addDay(),
        'end_date' => now()->addDays(3),
        'total_days' => 3,
        'reason' => 'Vacation',
        'status' => 'pending',
    ]);
    $leaveRequest->leaveApprovals()->create([
        'approver_id' => $anotherApprover->id,
        'level' => 1,
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->user)->get(route('leave-approvals.show', $leaveRequest));
    $response->assertStatus(403);
});

test('level 1 approver can approve the request sequentially', function () {
    $anotherApprover = Employee::factory()->create();
    $leaveRequest = LeaveRequest::create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $this->leaveType->id,
        'start_date' => now()->addDay(),
        'end_date' => now()->addDays(3),
        'total_days' => 3,
        'reason' => 'Vacation',
        'status' => 'pending',
    ]);
    $leaveRequest->leaveApprovals()->createMany([
        ['approver_id' => $this->employee->id, 'level' => 1, 'status' => 'pending'],
        ['approver_id' => $anotherApprover->id, 'level' => 2, 'status' => 'pending'],
    ]);

    $response = $this->actingAs($this->user)->from(route('leave-approvals.show', $leaveRequest))->post(route('leave-approvals.approve', $leaveRequest), [
        'notes' => 'L1 looks good',
    ]);

    $response->assertRedirect(route('leave-approvals.show', $leaveRequest));

    $approval1 = $leaveRequest->leaveApprovals()->where('level', 1)->first();
    expect($approval1->status)->toBe('approved');
    expect($approval1->notes)->toBe('L1 looks good');

    $leaveRequest->refresh();
    expect($leaveRequest->status)->toBe('pending'); // Still pending because level 2 is pending
});

test('level 2 approver can approve to finalize the request', function () {
    $anotherApprover = Employee::factory()->create();
    $leaveRequest = LeaveRequest::create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $this->leaveType->id,
        'start_date' => now()->addDay(),
        'end_date' => now()->addDays(3),
        'total_days' => 3,
        'reason' => 'Vacation',
        'status' => 'pending',
    ]);
    $leaveRequest->leaveApprovals()->createMany([
        ['approver_id' => $anotherApprover->id, 'level' => 1, 'status' => 'approved', 'action_date' => now()],
        ['approver_id' => $this->employee->id, 'level' => 2, 'status' => 'pending'],
    ]);

    $response = $this->actingAs($this->user)->from(route('leave-approvals.show', $leaveRequest))->post(route('leave-approvals.approve', $leaveRequest), [
        'notes' => 'L2 finalized',
    ]);

    $response->assertRedirect(route('leave-approvals.show', $leaveRequest));

    $approval2 = $leaveRequest->leaveApprovals()->where('level', 2)->first();
    expect($approval2->status)->toBe('approved');
    expect($approval2->notes)->toBe('L2 finalized');

    $leaveRequest->refresh();
    expect($leaveRequest->status)->toBe('approved'); // All levels approved
    expect($leaveRequest->approved_at)->not->toBeNull();
});

test('level 2 approver cannot approve while level 1 is pending', function () {
    $anotherApprover = Employee::factory()->create();
    $leaveRequest = LeaveRequest::create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $this->leaveType->id,
        'start_date' => now()->addDay(),
        'end_date' => now()->addDays(3),
        'total_days' => 3,
        'reason' => 'Vacation',
        'status' => 'pending',
    ]);
    $leaveRequest->leaveApprovals()->createMany([
        ['approver_id' => $anotherApprover->id, 'level' => 1, 'status' => 'pending'],
        ['approver_id' => $this->employee->id, 'level' => 2, 'status' => 'pending'],
    ]);

    $response = $this->actingAs($this->user)->from(route('leave-approvals.show', $leaveRequest))->post(route('leave-approvals.approve', $leaveRequest), [
        'notes' => 'Trying to skip order',
    ]);

    $response->assertStatus(403);
});

test('approver can reject the request', function () {
    $leaveRequest = LeaveRequest::create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $this->leaveType->id,
        'start_date' => now()->addDay(),
        'end_date' => now()->addDays(3),
        'total_days' => 3,
        'reason' => 'Vacation',
        'status' => 'pending',
    ]);
    $leaveRequest->leaveApprovals()->create([
        'approver_id' => $this->employee->id,
        'level' => 1,
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->user)->from(route('leave-approvals.show', $leaveRequest))->post(route('leave-approvals.reject', $leaveRequest), [
        'notes' => 'Rejected reason',
    ]);

    $response->assertRedirect(route('leave-approvals.show', $leaveRequest));

    $approval1 = $leaveRequest->leaveApprovals()->where('level', 1)->first();
    expect($approval1->status)->toBe('rejected');
    expect($approval1->notes)->toBe('Rejected reason');

    $leaveRequest->refresh();
    expect($leaveRequest->status)->toBe('rejected');
});

test('approvals index shows only requests awaiting the approver by default', function () {
    $levelOneApprover = Employee::factory()->create();
    $makeRequest = function (string $levelOneStatus) use ($levelOneApprover) {
        $leaveRequest = LeaveRequest::create([
            'employee_id' => $this->requester->id,
            'leave_type_id' => $this->leaveType->id,
            'start_date' => now()->addDay(),
            'end_date' => now()->addDays(3),
            'total_days' => 3,
            'reason' => 'Vacation',
            'status' => 'pending',
        ]);
        $leaveRequest->leaveApprovals()->createMany([
            ['approver_id' => $levelOneApprover->id, 'level' => 1, 'status' => $levelOneStatus],
            ['approver_id' => $this->employee->id, 'level' => 2, 'status' => 'pending'],
        ]);

        return $leaveRequest;
    };

    $myTurn = $makeRequest('approved');
    $makeRequest('pending');

    $this->actingAs($this->user)
        ->get(route('leave-approvals.index'))
        ->assertInertia(fn ($page) => $page
            ->component('leave-approvals/index')
            ->where('filters.scope', 'awaiting')
            ->has('leaveRequests.data', 1)
            ->where('leaveRequests.data.0.id', $myTurn->id)
            ->where('summary.awaiting', 1)
            ->where('summary.assigned', 2));

    $this->actingAs($this->user)
        ->get(route('leave-approvals.index', ['scope' => 'all']))
        ->assertInertia(fn ($page) => $page->has('leaveRequests.data', 2));
});

test('the final approval marks the leave working days as leave in the attendance', function () {
    $this->travelTo('2026-03-02 09:00:00');
    $annual = LeaveType::factory()->create(['unit_quota' => 'DAYS']);
    Holiday::factory()->create(['date' => '2026-03-11', 'is_collective_leave' => false]);
    // An attendance already recorded for a leave day is turned into leave.
    EmployeeAttendance::factory()->create(['employee_id' => $this->requester->id, 'date' => '2026-03-10', 'status' => 'absent']);

    $leaveRequest = LeaveRequest::factory()->create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $annual->id,
        'start_date' => '2026-03-09',
        'end_date' => '2026-03-16',
        'total_days' => 5,
        'status' => 'pending',
    ]);
    $leaveRequest->leaveApprovals()->createMany([
        ['approver_id' => $this->employee->id, 'level' => 1, 'status' => 'pending'],
        ['approver_id' => $this->employee->id, 'level' => 2, 'status' => 'pending'],
    ]);

    // Level 1 alone records nothing.
    $this->actingAs($this->user)->post(route('leave-approvals.approve', $leaveRequest));
    expect(EmployeeAttendance::where('status', 'leave')->count())->toBe(0);

    $this->actingAs($this->user)->post(route('leave-approvals.approve', $leaveRequest));

    $leaveDays = EmployeeAttendance::query()
        ->where('employee_id', $this->requester->id)
        ->where('status', 'leave')
        ->get()
        ->map(fn (EmployeeAttendance $attendance): string => $attendance->date->toDateString())
        ->sort()
        ->values()
        ->all();

    // Monday to Monday, without the weekend and the holiday on Wednesday.
    expect($leaveDays)->toBe(['2026-03-09', '2026-03-10', '2026-03-12', '2026-03-13', '2026-03-16'])
        ->and(EmployeeAttendance::where('employee_id', $this->requester->id)->count())->toBe(5);
});

test('a leave counted in months marks every calendar day as leave', function () {
    $maternity = LeaveType::factory()->create(['unit_quota' => 'MONTHS']);
    $leaveRequest = LeaveRequest::factory()->create([
        'employee_id' => $this->requester->id,
        'leave_type_id' => $maternity->id,
        'start_date' => '2026-03-06',
        'end_date' => '2026-03-09',
        'status' => 'pending',
    ]);
    $leaveRequest->leaveApprovals()->create(['approver_id' => $this->employee->id, 'level' => 1, 'status' => 'pending']);

    $this->actingAs($this->user)->post(route('leave-approvals.approve', $leaveRequest));

    expect(EmployeeAttendance::where('employee_id', $this->requester->id)->where('status', 'leave')->count())->toBe(4);
});

/**
 * A pending annual leave of the requester from Monday 9 to Friday 13 March 2026,
 * with the signed-in approver at level 1 and another employee at level 2.
 */
function pendingLeaveWithTwoLevels(): LeaveRequest
{
    $leaveRequest = LeaveRequest::factory()->create([
        'employee_id' => test()->requester->id,
        'leave_type_id' => LeaveType::factory()->create(['unit_quota' => 'DAYS'])->id,
        'start_date' => '2026-03-09',
        'end_date' => '2026-03-13',
        'total_days' => 5,
        'status' => 'pending',
    ]);
    $leaveRequest->leaveApprovals()->createMany([
        ['approver_id' => test()->employee->id, 'level' => 1, 'status' => 'pending'],
        ['approver_id' => Employee::factory()->create()->id, 'level' => 2, 'status' => 'pending'],
    ]);

    return $leaveRequest;
}

test('an approver can approve with other dates, keeping the requested dates', function () {
    $leaveRequest = pendingLeaveWithTwoLevels();

    $this->actingAs($this->user)
        ->post(route('leave-approvals.modify', $leaveRequest), [
            'start_date' => '2026-03-16',
            'end_date' => '2026-03-18',
            'notes' => 'Busy week, move it',
        ])
        ->assertSessionHasNoErrors();

    $leaveRequest->refresh();

    expect($leaveRequest->status)->toBe('pending')
        ->and($leaveRequest->start_date->toDateString())->toBe('2026-03-16')
        ->and($leaveRequest->end_date->toDateString())->toBe('2026-03-18')
        ->and($leaveRequest->total_days)->toBe(3)
        ->and($leaveRequest->original_start_date->toDateString())->toBe('2026-03-09')
        ->and($leaveRequest->original_end_date->toDateString())->toBe('2026-03-13')
        ->and($leaveRequest->leaveApprovals()->where('level', 1)->value('status'))->toBe('modified');
});

test('a modification at the last level approves the leave and marks the new dates in the attendance', function () {
    $leaveRequest = pendingLeaveWithTwoLevels();
    $leaveRequest->leaveApprovals()->where('level', 1)->update(['status' => 'approved']);
    $leaveRequest->leaveApprovals()->where('level', 2)->update(['approver_id' => $this->employee->id]);

    $this->actingAs($this->user)
        ->post(route('leave-approvals.modify', $leaveRequest), [
            'start_date' => '2026-03-12',
            'end_date' => '2026-03-13',
            'notes' => 'Two days only',
        ])
        ->assertSessionHasNoErrors();

    expect($leaveRequest->refresh()->status)->toBe('approved')
        ->and(EmployeeAttendance::where('employee_id', $this->requester->id)->where('status', 'leave')->count())->toBe(2);
});

test('modifying needs new dates that take a working day and a reason', function () {
    $leaveRequest = pendingLeaveWithTwoLevels();

    $this->actingAs($this->user)
        ->post(route('leave-approvals.modify', $leaveRequest), [])
        ->assertSessionHasErrors(['start_date', 'end_date', 'notes']);

    // Saturday and Sunday only.
    $this->actingAs($this->user)
        ->post(route('leave-approvals.modify', $leaveRequest), ['start_date' => '2026-03-14', 'end_date' => '2026-03-15', 'notes' => 'Weekend'])
        ->assertSessionHasErrors('end_date');

    expect($leaveRequest->refresh()->original_start_date)->toBeNull()
        ->and($leaveRequest->start_date->toDateString())->toBe('2026-03-09');
});

test('postponing ends the request and needs a reason', function () {
    $leaveRequest = pendingLeaveWithTwoLevels();

    $this->actingAs($this->user)
        ->post(route('leave-approvals.postpone', $leaveRequest), [])
        ->assertSessionHasErrors('notes');

    $this->actingAs($this->user)
        ->post(route('leave-approvals.postpone', $leaveRequest), ['notes' => 'Accreditation visit'])
        ->assertSessionHasNoErrors();

    expect($leaveRequest->refresh()->status)->toBe('postponed')
        ->and($leaveRequest->leaveApprovals()->where('level', 1)->value('status'))->toBe('postponed')
        ->and($leaveRequest->leaveApprovals()->where('level', 2)->value('status'))->toBe('pending');
});

test('the decision dates reach the page as full date-times', function () {
    $this->travelTo('2026-03-02 09:30:00');
    $leaveRequest = pendingLeaveWithTwoLevels();
    $leaveRequest->update(['submitted_at' => now()]);

    $this->actingAs($this->user)
        ->get(route('leave-approvals.show', $leaveRequest))
        ->assertInertia(fn ($page) => $page->where('leaveRequest.submitted_at', '2026-03-02T09:30:00.000000Z'));
});

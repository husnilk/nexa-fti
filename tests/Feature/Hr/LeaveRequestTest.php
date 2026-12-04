<?php

namespace Tests\Feature\Hr;

use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    $this->user = User::factory()->create();
    Permission::findOrCreate('leave.view', 'web');
    Permission::findOrCreate('leave.manage', 'web');
    Permission::findOrCreate('leave.manage', 'web');
    $this->user->givePermissionTo(['leave.view', 'leave.manage', 'leave.manage']);

    $this->employee = Employee::factory()->create();
    $this->approver1 = Employee::factory()->create();
    $this->approver2 = Employee::factory()->create();
    $this->leaveType = LeaveType::factory()->create();
});

test('can submit a leave request with two levels of approval', function () {
    $response = $this->actingAs($this->user)
        ->post(route('leave-requests.store'), [
            'employee_id' => $this->employee->id,
            'leave_type_id' => $this->leaveType->id,
            'start_date' => now()->addDay()->format('Y-m-d'),
            'end_date' => now()->addDays(3)->format('Y-m-d'),
            'total_days' => 3,
            'reason' => 'Vacation',
            'approver_level_1_id' => $this->approver1->id,
            'approver_level_2_id' => $this->approver2->id,
        ]);

    $response->assertRedirect(route('leave-requests.index'));

    $leaveRequest = LeaveRequest::first();
    expect($leaveRequest->status)->toBe('pending');
    expect($leaveRequest->leaveApprovals)->toHaveCount(2);
    expect($leaveRequest->leaveApprovals->where('level', 1)->first()->approver_id)->toBe($this->approver1->id);
    expect($leaveRequest->leaveApprovals->where('level', 2)->first()->approver_id)->toBe($this->approver2->id);
});

test('HR can no longer approve or reject a leave request', function () {
    $leaveRequest = LeaveRequest::factory()->create(['status' => 'pending']);

    $this->actingAs($this->user)
        ->post("/leave-requests/{$leaveRequest->id}/approve")
        ->assertNotFound();

    $this->actingAs($this->user)
        ->post("/leave-requests/{$leaveRequest->id}/reject")
        ->assertNotFound();

    expect($leaveRequest->refresh()->status)->toBe('pending');
});

test('HR can download a submitted leave request form but not a draft', function () {
    $submitted = LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id, 'status' => 'approved']);
    $draft = LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id, 'status' => 'draft']);

    $this->actingAs($this->user)
        ->get(route('leave-requests.pdf', $submitted))
        ->assertOk()
        ->assertDownload();

    $this->actingAs($this->user)
        ->get(route('leave-requests.pdf', $draft))
        ->assertNotFound();
});

test('HR can delete an undecided leave request but not a processed one', function (string $status, bool $deleted) {
    $leaveRequest = LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id, 'status' => $status]);

    $this->actingAs($this->user)->delete(route('leave-requests.destroy', $leaveRequest));

    expect(LeaveRequest::whereKey($leaveRequest->id)->exists())->toBe(! $deleted);
})->with([
    'pending' => ['pending', true],
    'cancelled' => ['cancelled', true],
    'approved' => ['approved', false],
    'rejected' => ['rejected', false],
    'postponed' => ['postponed', false],
]);

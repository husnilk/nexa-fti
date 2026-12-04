<?php

use App\Models\Employee;
use App\Models\Holiday;
use App\Models\OvertimeRequest;
use App\Models\OvertimeRequestMember;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    Permission::findOrCreate('personal.manage', 'web');
    Permission::findOrCreate('overtime.approval', 'web');

    // Requests are approved by the supervisor, then by the dean above them.
    $this->dean = Employee::factory()->create();
    User::find($this->dean->id)->givePermissionTo('overtime.approval');
    $this->supervisor = Employee::factory()->create(['supervisor_id' => $this->dean->id]);

    $this->user = User::factory()->create();
    $this->employee = Employee::factory()->create(['id' => $this->user->id, 'supervisor_id' => $this->supervisor->id]);
});

test('guest cannot access personal overtime requests', function () {
    $this->get(route('personal-overtime-requests.index'))
        ->assertRedirect(route('login'));
});

test('user without personal.manage permission cannot access personal overtime requests', function () {
    $unauthorizedUser = User::factory()->create();
    Employee::factory()->create(['id' => $unauthorizedUser->id]);

    $this->actingAs($unauthorizedUser)
        ->get(route('personal-overtime-requests.index'))
        ->assertForbidden();
});

test('user with personal.manage permission but no employee profile gets forbidden', function () {
    $userWithoutEmployee = User::factory()->create();
    $userWithoutEmployee->givePermissionTo('personal.manage');

    $this->actingAs($userWithoutEmployee)
        ->get(route('personal-overtime-requests.index'))
        ->assertForbidden();
});

test('authorized user can view personal overtime requests index', function () {
    $this->user->givePermissionTo('personal.manage');

    $request = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'pending',
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.index'))
        ->assertSuccessful();
});

test('the create page shows who will approve the request', function () {
    $this->user->givePermissionTo('personal.manage');

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.create'))
        ->assertInertia(fn ($page) => $page
            ->component('personal-overtime-requests/create')
            ->where('approvalRoute.level1.id', $this->supervisor->id)
            ->where('approvalRoute.level2.id', $this->dean->id)
            ->where('approvalRoute.level1Automatic', false)
            ->where('approvalRoute.error', null)
            ->where('scheduleRules.minHours', 2)
            ->where('scheduleRules.maxHoursWorkday', 4)
            ->where('scheduleRules.maxHoursDayOff', 8));
});

test('a request cannot be submitted without a supervisor to approve it', function () {
    $this->user->givePermissionTo('personal.manage');
    $this->employee->update(['supervisor_id' => null]);

    $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.store'), [
            'title' => 'Migration Work',
            'description' => 'Upgrading database servers',
            'request_date' => '2026-12-03',
            'planned_start_time' => '17:00',
            'planned_end_time' => '21:00',
            'members' => [[
                'employee_id' => $this->employee->id,
                'job_desc' => 'Backup',
                'planned_hours' => 4,
            ]],
        ])
        ->assertSessionHasErrors('approval');

    expect(OvertimeRequest::count())->toBe(0);
});

test('authorized user can submit new personal overtime request', function () {
    $this->user->givePermissionTo('personal.manage');

    $memberEmployee = Employee::factory()->create();

    $data = [
        'title' => 'Migration Work',
        'description' => 'Upgrading database servers',
        'request_date' => '2026-12-03',
        'planned_start_time' => '17:00',
        'planned_end_time' => '21:00',
        'members' => [
            [
                'employee_id' => $this->employee->id,
                'role' => 'Lead',
                'job_desc' => 'Perform backup and migration script',
                'planned_hours' => 4,
            ],
            [
                'employee_id' => $memberEmployee->id,
                'role' => 'Support',
                'job_desc' => 'Verify frontend connectivity',
                'planned_hours' => 4,
            ],
        ],
    ];

    $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.store'), $data)
        ->assertRedirect(route('personal-overtime-requests.index'));

    $this->assertDatabaseHas('overtime_requests', [
        'submitted_by' => $this->employee->id,
        'title' => 'Migration Work',
        'status' => 'pending',
        'planned_start_time' => '2026-12-03 17:00:00',
        'planned_end_time' => '2026-12-03 21:00:00',
    ]);

    $overtimeRequest = OvertimeRequest::where('submitted_by', $this->employee->id)->first();
    $this->assertCount(2, $overtimeRequest->members);
    expect($overtimeRequest->approvalLogs()->pluck('approver_id', 'level')->all())
        ->toBe([1 => $this->supervisor->id, 2 => $this->dean->id]);
    $this->assertDatabaseHas('overtime_request_members', [
        'overtime_request_id' => $overtimeRequest->id,
        'employee_id' => $this->employee->id,
        'role' => 'Lead',
        'planned_hours' => 4,
    ]);
    $this->assertDatabaseHas('overtime_request_members', [
        'overtime_request_id' => $overtimeRequest->id,
        'employee_id' => $memberEmployee->id,
        'role' => 'Support',
        'planned_hours' => 4,
    ]);
});

test('an end time before the start time runs into the next day', function () {
    $this->user->givePermissionTo('personal.manage');

    $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.store'), [
            'title' => 'Night maintenance',
            'description' => 'Network switch replacement',
            'request_date' => '2026-12-03',
            'planned_start_time' => '22:00',
            'planned_end_time' => '02:00',
            'members' => [[
                'employee_id' => $this->employee->id,
                'job_desc' => 'Replace the core switch',
                'planned_hours' => 4,
            ]],
        ])
        ->assertRedirect(route('personal-overtime-requests.index'));

    $this->assertDatabaseHas('overtime_requests', [
        'title' => 'Night maintenance',
        'planned_start_time' => '2026-12-03 22:00:00',
        'planned_end_time' => '2026-12-04 02:00:00',
    ]);
});

test('a request needs a description, a job description per member and clock times', function () {
    $this->user->givePermissionTo('personal.manage');

    $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.store'), [
            'title' => 'Migration Work',
            'description' => '',
            'request_date' => '2026-12-03',
            'planned_start_time' => '2026-12-03 17:00:00',
            'planned_end_time' => '17:00',
            'members' => [[
                'employee_id' => $this->employee->id,
                'job_desc' => '',
                'planned_hours' => 4,
            ]],
        ])
        ->assertSessionHasErrors(['description', 'members.0.job_desc', 'planned_start_time']);

    $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.store'), [
            'title' => 'Migration Work',
            'description' => 'Upgrading database servers',
            'request_date' => '2026-12-03',
            'planned_start_time' => '17:00',
            'planned_end_time' => '17:00',
            'members' => [[
                'employee_id' => $this->employee->id,
                'job_desc' => 'Backup',
                'planned_hours' => 4,
            ]],
        ])
        ->assertSessionHasErrors(['planned_end_time']);

    expect(OvertimeRequest::count())->toBe(0);
});

/** A valid submission for the signed-in employee on the given date and times. */
function overtimeSubmission(Employee $employee, string $date, string $start, string $end, float $plannedHours = 2): array
{
    return [
        'title' => 'Migration Work',
        'description' => 'Upgrading database servers',
        'request_date' => $date,
        'planned_start_time' => $start,
        'planned_end_time' => $end,
        'members' => [[
            'employee_id' => $employee->id,
            'job_desc' => 'Backup',
            'planned_hours' => $plannedHours,
        ]],
    ];
}

test('overtime has to be outside office hours and within the day\'s duration limits', function (string $date, string $start, string $end, ?string $failingField) {
    $this->user->givePermissionTo('personal.manage');

    $response = $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.store'), overtimeSubmission($this->employee, $date, $start, $end));

    if ($failingField === null) {
        $response->assertSessionHasNoErrors();
        expect(OvertimeRequest::count())->toBe(1);
    } else {
        $response->assertSessionHasErrors($failingField);
        expect(OvertimeRequest::count())->toBe(0);
    }
})->with([
    'weekday evening, 2 hours' => ['2026-12-03', '16:00', '18:00', null],
    'weekday evening, 4 hours' => ['2026-12-03', '18:00', '22:00', null],
    'weekday early morning before office hours' => ['2026-12-03', '05:00', '07:30', null],
    'weekday, overlaps office hours' => ['2026-12-03', '15:00', '18:00', 'planned_start_time'],
    'friday office hours run until 16:30' => ['2026-12-04', '16:00', '19:00', 'planned_start_time'],
    'weekday, shorter than 2 hours' => ['2026-12-03', '17:00', '18:30', 'planned_end_time'],
    'weekday, longer than 4 hours' => ['2026-12-03', '17:00', '21:30', 'planned_end_time'],
    'saturday during the day, 8 hours' => ['2026-12-05', '08:00', '16:00', null],
    'saturday, longer than 8 hours' => ['2026-12-05', '08:00', '16:30', 'planned_end_time'],
    'sunday night into monday office hours' => ['2026-12-06', '23:45', '07:45', 'planned_start_time'],
]);

test('a holiday on a weekday counts as a day off', function () {
    $this->user->givePermissionTo('personal.manage');
    Holiday::factory()->create(['date' => '2026-12-03', 'name' => 'Hari Libur']);

    $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.store'), overtimeSubmission($this->employee, '2026-12-03', '08:00', '16:00'))
        ->assertSessionHasNoErrors();

    expect(OvertimeRequest::count())->toBe(1);
});

test('a member cannot plan more hours than the overtime lasts', function () {
    $this->user->givePermissionTo('personal.manage');

    $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.store'), overtimeSubmission($this->employee, '2026-12-03', '17:00', '19:00', 3))
        ->assertSessionHasErrors('members.0.planned_hours');

    expect(OvertimeRequest::count())->toBe(0);
});

test('the schedule rules also apply when a request is updated', function () {
    $this->user->givePermissionTo('personal.manage');
    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'pending',
    ]);

    $this->actingAs($this->user)
        ->put(route('personal-overtime-requests.update', $overtimeRequest), overtimeSubmission($this->employee, '2026-12-03', '10:00', '12:00'))
        ->assertSessionHasErrors('planned_start_time');
});

test('authorized user can view details of their own overtime request', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.show', $overtimeRequest->id))
        ->assertSuccessful();
});

test('authorized user can view details if they are a member of the overtime request', function () {
    $this->user->givePermissionTo('personal.manage');

    $otherUser = User::factory()->create();
    $otherEmployee = Employee::factory()->create(['id' => $otherUser->id]);

    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $otherEmployee->id,
    ]);

    OvertimeRequestMember::factory()->create([
        'overtime_request_id' => $overtimeRequest->id,
        'employee_id' => $this->employee->id,
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.show', $overtimeRequest->id))
        ->assertSuccessful();
});

test('authorized user cannot view other overtime requests they are not involved in', function () {
    $this->user->givePermissionTo('personal.manage');

    $otherEmployee = Employee::factory()->create();
    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $otherEmployee->id,
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.show', $overtimeRequest->id))
        ->assertForbidden();
});

test('authorized user can edit/modify their pending request', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'pending',
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.edit', $overtimeRequest->id))
        ->assertSuccessful();
});

test('authorized user cannot edit/modify their request if not pending', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'approved',
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.edit', $overtimeRequest->id))
        ->assertStatus(400); // 400 Bad Request
});

test('a request can no longer be edited or cancelled once an approver has decided on it', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'pending',
    ]);
    $overtimeRequest->approvalLogs()->create(['approver_id' => $this->supervisor->id, 'level' => 1, 'status' => 'approved', 'is_automatic' => true]);
    $overtimeRequest->approvalLogs()->create(['approver_id' => $this->dean->id, 'level' => 2, 'status' => 'pending']);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.edit', $overtimeRequest))
        ->assertSuccessful();

    $overtimeRequest->approvalLogs()->where('level', 1)->update(['is_automatic' => false]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.show', $overtimeRequest))
        ->assertInertia(fn ($page) => $page->where('canModify', false));
    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.edit', $overtimeRequest))
        ->assertStatus(400);
    $this->actingAs($this->user)
        ->delete(route('personal-overtime-requests.destroy', $overtimeRequest))
        ->assertStatus(400);

    expect(OvertimeRequest::find($overtimeRequest->id))->not->toBeNull();
});

test('authorized user can update their pending request', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'pending',
    ]);

    $data = [
        'title' => 'Updated Title',
        'description' => 'Updated Desc',
        'request_date' => '2026-12-03',
        'planned_start_time' => '17:00',
        'planned_end_time' => '21:00',
        'members' => [
            [
                'employee_id' => $this->employee->id,
                'role' => 'Updated Lead',
                'job_desc' => 'Updated Task',
                'planned_hours' => 3,
            ],
        ],
    ];

    $this->actingAs($this->user)
        ->put(route('personal-overtime-requests.update', $overtimeRequest->id), $data)
        ->assertRedirect(route('personal-overtime-requests.show', $overtimeRequest->id));

    $this->assertDatabaseHas('overtime_requests', [
        'id' => $overtimeRequest->id,
        'title' => 'Updated Title',
        'planned_start_time' => '2026-12-03 17:00:00',
    ]);
    $this->assertDatabaseHas('overtime_request_members', [
        'overtime_request_id' => $overtimeRequest->id,
        'job_desc' => 'Updated Task',
    ]);
});

test('authorized user can delete/cancel their pending request', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'pending',
    ]);

    $this->actingAs($this->user)
        ->delete(route('personal-overtime-requests.destroy', $overtimeRequest->id))
        ->assertRedirect(route('personal-overtime-requests.index'));

    $this->assertDatabaseMissing('overtime_requests', [
        'id' => $overtimeRequest->id,
    ]);
});

test('authorized user can view report page for their approved request redirects to show', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'approved',
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.report', $overtimeRequest->id))
        ->assertRedirect(route('personal-overtime-requests.show', $overtimeRequest->id));
});

test('authorized user submitting completion report redirects to show without action', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'approved',
    ]);

    $member = OvertimeRequestMember::factory()->create([
        'overtime_request_id' => $overtimeRequest->id,
        'employee_id' => $this->employee->id,
        'planned_hours' => 4,
    ]);

    $data = [
        'members' => [
            [
                'id' => $member->id,
                'actual_start_time' => now()->format('Y-m-d H:i:s'),
                'actual_end_time' => now()->addHours(5)->format('Y-m-d H:i:s'),
                'actual_hours' => 5,
            ],
        ],
    ];

    $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.complete', $overtimeRequest->id), $data)
        ->assertRedirect(route('personal-overtime-requests.show', $overtimeRequest->id));

    $this->assertDatabaseHas('overtime_requests', [
        'id' => $overtimeRequest->id,
        'status' => 'approved',
    ]);

    $this->assertDatabaseHas('overtime_request_members', [
        'id' => $member->id,
        'actual_hours' => null,
    ]);
});

test('member of overtime request can view report page for approved request', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'status' => 'approved',
    ]);

    $member = OvertimeRequestMember::factory()->create([
        'overtime_request_id' => $overtimeRequest->id,
        'employee_id' => $this->employee->id,
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.my-report', $overtimeRequest->id))
        ->assertRedirect(route('personal-overtime-requests.show', $overtimeRequest->id));
});

test('member of overtime request can submit their overtime report', function () {
    $this->user->givePermissionTo('personal.manage');

    $overtimeRequest = OvertimeRequest::factory()->create([
        'status' => 'approved',
    ]);

    $member = OvertimeRequestMember::factory()->create([
        'overtime_request_id' => $overtimeRequest->id,
        'employee_id' => $this->employee->id,
        'planned_hours' => 4,
    ]);

    $data = [
        'actual_start_time' => now()->format('Y-m-d H:i:s'),
        'actual_end_time' => now()->addHours(5)->format('Y-m-d H:i:s'),
        'actual_hours' => 5,
        'activity' => 'Finished migration and ran verification tests',
        'outcome' => 'All systems functional and verified',
    ];

    $this->actingAs($this->user)
        ->post(route('personal-overtime-requests.store-my-report', $overtimeRequest->id), $data)
        ->assertRedirect(route('personal-overtime-requests.show', $overtimeRequest->id));

    $this->assertDatabaseHas('overtime_request_members', [
        'id' => $member->id,
        'actual_hours' => 5,
        'activity' => 'Finished migration and ran verification tests',
        'outcome' => 'All systems functional and verified',
    ]);

    // Since this is the only member and has reported, request status should automatically become completed
    $this->assertDatabaseHas('overtime_requests', [
        'id' => $overtimeRequest->id,
        'status' => 'completed',
    ]);
});

test('index lists only requests the employee is involved in, filtered by status, with a summary', function () {
    $this->user->givePermissionTo('personal.manage');

    $pending = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'status' => 'pending',
    ]);
    $asMember = OvertimeRequest::factory()->create(['status' => 'approved']);
    OvertimeRequestMember::factory()->create([
        'overtime_request_id' => $asMember->id,
        'employee_id' => $this->employee->id,
    ]);
    OvertimeRequest::factory()->create(['status' => 'pending']);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.index'))
        ->assertInertia(fn ($page) => $page
            ->component('personal-overtime-requests/index')
            ->has('overtimeRequests.data', 2)
            ->where('summary.pending', 1)
            ->where('summary.approved', 1)
            ->where('currentEmployeeId', $this->employee->id));

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.index', ['status' => 'pending']))
        ->assertInertia(fn ($page) => $page
            ->has('overtimeRequests.data', 1)
            ->where('overtimeRequests.data.0.id', $pending->id)
            ->where('filters.status', 'pending'));
});

test('index can be searched by title or request number', function () {
    $this->user->givePermissionTo('personal.manage');

    $match = OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'title' => 'Server migration',
        'description' => null,
    ]);
    OvertimeRequest::factory()->create([
        'submitted_by' => $this->employee->id,
        'title' => 'Stock opname',
        'description' => null,
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-overtime-requests.index', ['search' => 'migration']))
        ->assertInertia(fn ($page) => $page
            ->has('overtimeRequests.data', 1)
            ->where('overtimeRequests.data.0.id', $match->id));
});

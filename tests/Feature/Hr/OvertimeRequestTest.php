<?php

namespace Tests\Feature\Hr;

use App\Models\Employee;
use App\Models\OvertimeRequest;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    $this->user = User::factory()->create();
    Permission::findOrCreate('overtime.view', 'web');
    Permission::findOrCreate('overtime.manage', 'web');
    Permission::findOrCreate('overtime.manage', 'web');
    $this->user->givePermissionTo(['overtime.view', 'overtime.manage', 'overtime.manage']);

    Permission::findOrCreate('overtime.approval', 'web');
    $this->approver = Employee::factory()->create();
    User::find($this->approver->id)->givePermissionTo('overtime.approval');
    $supervisor = Employee::factory()->create(['supervisor_id' => $this->approver->id]);
    $this->employee1 = Employee::factory()->create(['supervisor_id' => $supervisor->id]);
    $this->employee2 = Employee::factory()->create();
});

test('can submit an overtime request with multiple members', function () {
    $response = $this->actingAs($this->user)
        ->post(route('overtime-requests.store'), [
            'request_number' => 'OT-001',
            'title' => 'Urgent Project',
            'description' => 'Working late for project deadline',
            'request_date' => '2026-12-03',
            'planned_start_time' => '2026-12-03 17:00:00',
            'planned_end_time' => '2026-12-03 20:00:00',
            'submitted_by' => $this->employee1->id,
            'members' => [
                [
                    'employee_id' => $this->employee1->id,
                    'role' => 'Developer',
                    'job_desc' => 'Coding',
                    'planned_hours' => 3,
                ],
                [
                    'employee_id' => $this->employee2->id,
                    'role' => 'QA',
                    'job_desc' => 'Testing',
                    'planned_hours' => 3,
                ],
            ],
        ]);

    $response->assertRedirect(route('overtime-requests.index'));

    $overtimeRequest = OvertimeRequest::first();
    expect($overtimeRequest->status)->toBe('pending');
    expect($overtimeRequest->members)->toHaveCount(2);
    expect($overtimeRequest->members->pluck('employee_id')->toArray())->toContain($this->employee1->id, $this->employee2->id);
});

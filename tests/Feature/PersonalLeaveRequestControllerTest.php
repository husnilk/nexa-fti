<?php

use App\Actions\MakeLeaveRequestForm;
use App\Models\Employee;
use App\Models\EmployeePositionHistory;
use App\Models\EmployeeRank;
use App\Models\EmployeeRankHistory;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Organization;
use App\Models\Permission;
use App\Models\Position;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

use function Pest\Laravel\travelTo;

uses(RefreshDatabase::class);

beforeEach(function () {
    // Monday 2 March 2026.
    travelTo('2026-03-02 09:00:00');

    $this->user = User::factory()->create();
    $this->supervisor = Employee::factory()->create(['name' => 'Siti Supervisor']);
    $this->employee = Employee::factory()->create([
        'id' => $this->user->id,
        'supervisor_id' => $this->supervisor->id,
        'join_date' => '2015-01-05',
    ]);
    $this->approver = Employee::factory()->create();

    Permission::findOrCreate('personal.manage', 'web');
});

/**
 * A valid leave request, with the given changes.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function leaveRequestData(LeaveType $leaveType, array $overrides = []): array
{
    return [
        'action' => 'submit',
        'leave_type_id' => $leaveType->id,
        'start_date' => '2026-03-09',
        'end_date' => '2026-03-13',
        'reason' => 'Family matters',
        'address_leave' => 'Jl. Limau Manis',
        'contact_leave' => '0812',
        'approver_level_2_id' => test()->approver->id,
        ...$overrides,
    ];
}

function annualLeave(): LeaveType
{
    return LeaveType::factory()->create([
        'code' => 'CT',
        'name' => 'Cuti Tahunan',
        'default_quota' => 12,
        'unit_quota' => 'DAYS',
        'max_quota' => 16,
        'rollover_quota' => 6,
        'requires_attachment' => false,
    ]);
}

test('guest cannot access personal leave requests', function () {
    $this->get(route('personal-leave-requests.index'))
        ->assertRedirect(route('login'));
});

test('user without personal.manage permission cannot access personal leave requests', function () {
    $unauthorizedUser = User::factory()->create();
    Employee::factory()->create(['id' => $unauthorizedUser->id]);

    $this->actingAs($unauthorizedUser)
        ->get(route('personal-leave-requests.index'))
        ->assertForbidden();
});

test('user with personal.manage permission but no employee profile gets forbidden', function () {
    $userWithoutEmployee = User::factory()->create();
    $userWithoutEmployee->givePermissionTo('personal.manage');

    $this->actingAs($userWithoutEmployee)
        ->get(route('personal-leave-requests.index'))
        ->assertForbidden();
});

test('authorized user can view personal leave requests index', function () {
    $this->user->givePermissionTo('personal.manage');

    $leaveType = LeaveType::factory()->create();
    $leaveRequest = LeaveRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'leave_type_id' => $leaveType->id,
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.index'))
        ->assertSuccessful();
});

test('index lists only own requests, filtered by status', function () {
    $this->user->givePermissionTo('personal.manage');

    $annual = LeaveType::factory()->create(['name' => 'Annual Leave']);
    $other = Employee::factory()->create();

    LeaveRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'leave_type_id' => $annual->id,
        'status' => 'approved',
        'start_date' => today()->startOfYear()->addDays(10),
        'end_date' => today()->startOfYear()->addDays(12),
        'total_days' => 3,
    ]);
    $pending = LeaveRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'leave_type_id' => $annual->id,
        'status' => 'pending',
    ]);
    LeaveRequest::factory()->create([
        'employee_id' => $other->id,
        'leave_type_id' => $annual->id,
        'status' => 'pending',
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.index', ['status' => 'pending']))
        ->assertInertia(fn ($page) => $page
            ->component('personal-leave-requests/index')
            ->has('leaveRequests.data', 1)
            ->where('leaveRequests.data.0.id', $pending->id)
            ->where('summary.pending', 1)
            ->where('summary.approved', 1)
            ->where('summary.days_taken_this_year', 3));
});

test('authorized user can view details of their own leave request', function () {
    $this->user->givePermissionTo('personal.manage');

    $leaveType = LeaveType::factory()->create();
    $leaveRequest = LeaveRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'leave_type_id' => $leaveType->id,
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.show', $leaveRequest->id))
        ->assertSuccessful();
});

test('authorized user cannot view other employees leave requests', function () {
    $this->user->givePermissionTo('personal.manage');

    $otherEmployee = Employee::factory()->create();
    $leaveType = LeaveType::factory()->create();
    $otherRequest = LeaveRequest::factory()->create([
        'employee_id' => $otherEmployee->id,
        'leave_type_id' => $leaveType->id,
    ]);

    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.show', $otherRequest->id))
        ->assertForbidden();
});

test('the form shows the employee, their supervisor as level 1 approver and their quota', function () {
    $this->user->givePermissionTo('personal.manage');
    $organization = Organization::factory()->create(['name' => 'Departemen Sistem Informasi']);
    $this->employee->update(['organization_id' => $organization->id]);
    $rank = EmployeeRank::factory()->create(['code' => 'III/c', 'name' => 'Penata']);
    EmployeeRankHistory::create(['employee_id' => $this->employee->id, 'employee_rank_id' => $rank->id, 'start_date' => '2020-04-01', 'decree_number' => 'SK-1']);
    $head = Position::factory()->create(['name' => 'Ketua Departemen']);
    $formerHead = Position::factory()->create(['name' => 'Sekretaris Departemen']);
    EmployeePositionHistory::create(['employee_id' => $this->employee->id, 'position_id' => $head->id, 'start_date' => '2024-01-01']);
    EmployeePositionHistory::create(['employee_id' => $this->employee->id, 'position_id' => $head->id, 'start_date' => '2023-01-01', 'end_date' => '2023-12-31']);
    EmployeePositionHistory::create(['employee_id' => $this->employee->id, 'position_id' => $formerHead->id, 'start_date' => '2020-01-01', 'end_date' => '2022-12-31']);
    $annual = annualLeave();
    Holiday::create(['date' => '2026-03-20', 'name' => 'Nyepi']);

    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('personal-leave-requests/create')
            ->where('employee.name', $this->employee->name)
            ->where('employee.emp_number', $this->employee->emp_number)
            ->where('employee.organization', 'Departemen Sistem Informasi')
            ->where('employee.rank', 'III/c Penata')
            ->where('employee.positions', ['Ketua Departemen'])
            ->where('employee.service', ['years' => 11, 'months' => 1])
            ->where('supervisor.id', $this->supervisor->id)
            ->where('approvers', fn ($approvers) => collect($approvers)->pluck('id')->contains($this->approver->id)
                && collect($approvers)->pluck('id')->doesntContain($this->employee->id)
                && collect($approvers)->pluck('id')->doesntContain($this->supervisor->id))
            ->where("quotas.{$annual->id}.available", 16)
            ->has('holidays', 1));
});

test('the direct supervisor always approves first, whoever the form names', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($annual, [
            'approver_level_1_id' => $this->approver->id,
        ]))
        ->assertRedirect(route('personal-leave-requests.index'))
        ->assertSessionHasNoErrors();

    $leaveRequest = LeaveRequest::where('employee_id', $this->employee->id)->sole();

    expect($leaveRequest->status)->toBe('pending')
        ->and($leaveRequest->leaveApprovals()->orderBy('level')->pluck('approver_id')->all())
        ->toBe([$this->supervisor->id, $this->approver->id]);
});

test('a request cannot be submitted without a direct supervisor', function () {
    $this->user->givePermissionTo('personal.manage');
    $this->employee->update(['supervisor_id' => null]);

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData(annualLeave()))
        ->assertSessionHasErrors('approver_level_1_id');

    expect(LeaveRequest::count())->toBe(0);
});

test('the level 2 approver cannot be the requester or the direct supervisor', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();

    foreach ([$this->employee->id, $this->supervisor->id] as $approverId) {
        $this->actingAs($this->user)
            ->post(route('personal-leave-requests.store'), leaveRequestData($annual, ['approver_level_2_id' => $approverId]))
            ->assertSessionHasErrors('approver_level_2_id');
    }

    expect(LeaveRequest::count())->toBe(0);
});

test('the days are counted without weekends, holidays and cuti bersama', function () {
    $this->user->givePermissionTo('personal.manage');
    Holiday::create(['date' => '2026-03-11', 'name' => 'Isra Mikraj']);
    Holiday::create(['date' => '2026-03-12', 'name' => 'Cuti Bersama Isra Mikraj', 'is_collective_leave' => true]);

    // Monday 9 to Monday 16 March: 6 weekdays, less a holiday and a cuti bersama day.
    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData(annualLeave(), [
            'end_date' => '2026-03-16',
            'total_days' => 30,
        ]))
        ->assertSessionHasNoErrors();

    expect(LeaveRequest::sole()->total_days)->toBe(4);
});

test('a request on weekends and holidays only is refused', function () {
    $this->user->givePermissionTo('personal.manage');

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData(annualLeave(), [
            'start_date' => '2026-03-07',
            'end_date' => '2026-03-08',
        ]))
        ->assertSessionHasErrors('end_date');

    expect(LeaveRequest::count())->toBe(0);
});

test('the annual quota carries over unused days and counts pending requests', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();
    LeaveRequest::factory()->create(['employee_id' => $this->employee->id, 'leave_type_id' => $annual->id, 'status' => 'approved', 'start_date' => '2025-06-02', 'end_date' => '2025-06-13', 'total_days' => 10]);
    LeaveRequest::factory()->create(['employee_id' => $this->employee->id, 'leave_type_id' => $annual->id, 'status' => 'pending', 'start_date' => '2026-02-02', 'end_date' => '2026-02-06', 'total_days' => 5]);
    LeaveRequest::factory()->create(['employee_id' => $this->employee->id, 'leave_type_id' => $annual->id, 'status' => 'rejected', 'start_date' => '2026-02-09', 'end_date' => '2026-02-13', 'total_days' => 5]);

    // 12 this year + 2 left from last year = 14, less 5 pending = 9.
    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.create'))
        ->assertInertia(fn (Assert $page) => $page
            ->where("quotas.{$annual->id}.entitlement", 14)
            ->where("quotas.{$annual->id}.rollover", 2)
            ->where("quotas.{$annual->id}.used", 5)
            ->where("quotas.{$annual->id}.available", 9));

    // 10 working days, 9 left.
    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($annual, ['end_date' => '2026-03-20']))
        ->assertSessionHasErrors('end_date');

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($annual, ['end_date' => '2026-03-19']))
        ->assertSessionHasNoErrors();
});

test('the entitlement never goes above the maximum quota', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();

    // Nothing taken last year: 12 + 6 carried over is capped at 16.
    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.create'))
        ->assertInertia(fn (Assert $page) => $page
            ->where("quotas.{$annual->id}.rollover", 6)
            ->where("quotas.{$annual->id}.entitlement", 16));
});

test('nothing carries over for an employee who joined after the start of last year', function () {
    $this->user->givePermissionTo('personal.manage');
    $this->employee->update(['join_date' => '2025-07-01']);
    $annual = annualLeave();

    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.create'))
        ->assertInertia(fn (Assert $page) => $page
            ->where("quotas.{$annual->id}.rollover", 0)
            ->where("quotas.{$annual->id}.available", 12));
});

test('a leave counted in months runs through the calendar up to its longest period', function () {
    $this->user->givePermissionTo('personal.manage');
    $maternity = LeaveType::factory()->create(['code' => 'CM', 'default_quota' => 3, 'unit_quota' => 'MONTHS', 'max_quota' => 3, 'requires_attachment' => false]);

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($maternity, ['start_date' => '2026-03-09', 'end_date' => '2026-06-09']))
        ->assertSessionHasErrors('end_date');

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($maternity, ['start_date' => '2026-03-09', 'end_date' => '2026-06-08']))
        ->assertSessionHasNoErrors();

    expect(LeaveRequest::sole()->total_days)->toBe(92);
});

test('a leave type that needs a supporting document requires one and stores it', function () {
    $this->user->givePermissionTo('personal.manage');
    Storage::fake('public');
    $sick = LeaveType::factory()->create(['code' => 'CS', 'default_quota' => 12, 'unit_quota' => 'MONTHS', 'max_quota' => 18, 'requires_attachment' => true]);

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($sick))
        ->assertSessionHasErrors('attachment');

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($sick, [
            'attachment' => UploadedFile::fake()->create('surat-dokter.pdf', 100, 'application/pdf'),
        ]))
        ->assertSessionHasNoErrors();

    Storage::disk('public')->assertExists(LeaveRequest::sole()->attachment);
});

test('HR can mark a holiday as cuti bersama', function () {
    $hr = User::factory()->create();
    $hr->givePermissionTo(Permission::findOrCreate('hr.manage', 'web'));

    $this->actingAs($hr)
        ->post(route('holidays.store'), ['date' => '2026-03-12', 'name' => 'Cuti Bersama Isra Mikraj', 'is_collective_leave' => true])
        ->assertSessionHasNoErrors();

    expect(Holiday::sole()->is_collective_leave)->toBeTrue();
});

test('a draft is saved without approvals or a quota check and stays hidden from HR', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();

    // 20 working days: more than the quota, which a draft does not check yet.
    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($annual, [
            'action' => 'draft',
            'end_date' => '2026-04-03',
            'reason' => null,
            'approver_level_2_id' => null,
        ]))
        ->assertRedirect(route('personal-leave-requests.index'))
        ->assertSessionHasNoErrors();

    $draft = LeaveRequest::where('employee_id', $this->employee->id)->sole();

    expect($draft->status)->toBe('draft')
        ->and($draft->submitted_at)->toBeNull()
        ->and($draft->leaveApprovals()->count())->toBe(0);

    $hr = User::factory()->create();
    Employee::factory()->create(['id' => $hr->id]);
    $hr->givePermissionTo(Permission::findOrCreate('leave.view', 'web'));

    $this->actingAs($hr)
        ->get(route('leave-requests.show', $draft))
        ->assertNotFound();
});

test('submitting a draft sends it to the supervisor and the level 2 approver', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();
    $draft = LeaveRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'leave_type_id' => $annual->id,
        'status' => 'draft',
        'submitted_at' => null,
    ]);

    $this->actingAs($this->user)
        ->put(route('personal-leave-requests.update', $draft), leaveRequestData($annual))
        ->assertRedirect(route('personal-leave-requests.show', $draft))
        ->assertSessionHasNoErrors();

    $draft->refresh();

    expect($draft->status)->toBe('pending')
        ->and($draft->submitted_at)->not->toBeNull()
        ->and($draft->total_days)->toBe(5)
        ->and($draft->leaveApprovals()->orderBy('level')->pluck('approver_id')->all())
        ->toBe([$this->supervisor->id, $this->approver->id]);
});

test('a pending request can be changed while the supervisor has not acted, without counting its own days', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();
    $otherApprover = Employee::factory()->create();

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($annual, ['end_date' => '2026-03-20']))
        ->assertSessionHasNoErrors();

    $leaveRequest = LeaveRequest::where('employee_id', $this->employee->id)->sole();

    // 16 available: these 10 days must not be counted against the change to 15 days.
    $this->actingAs($this->user)
        ->put(route('personal-leave-requests.update', $leaveRequest), leaveRequestData($annual, [
            'end_date' => '2026-03-27',
            'approver_level_2_id' => $otherApprover->id,
        ]))
        ->assertSessionHasNoErrors();

    $leaveRequest->refresh();

    expect($leaveRequest->status)->toBe('pending')
        ->and($leaveRequest->total_days)->toBe(15)
        ->and($leaveRequest->leaveApprovals()->count())->toBe(2)
        ->and($leaveRequest->leaveApprovals()->where('level', 2)->value('approver_id'))->toBe($otherApprover->id);
});

test('a request can no longer be changed once the supervisor has acted', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($annual))
        ->assertSessionHasNoErrors();

    $leaveRequest = LeaveRequest::where('employee_id', $this->employee->id)->sole();
    $leaveRequest->leaveApprovals()->where('level', 1)->update(['status' => 'approved']);

    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.edit', $leaveRequest))
        ->assertRedirect(route('personal-leave-requests.show', $leaveRequest));

    $this->actingAs($this->user)
        ->put(route('personal-leave-requests.update', $leaveRequest), leaveRequestData($annual, ['end_date' => '2026-03-10']))
        ->assertRedirect(route('personal-leave-requests.show', $leaveRequest));

    expect($leaveRequest->refresh()->total_days)->toBe(5);
});

test('an employee cannot change or cancel another employee\'s request', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();
    $others = LeaveRequest::factory()->create(['leave_type_id' => $annual->id, 'status' => 'pending']);

    $this->actingAs($this->user)
        ->put(route('personal-leave-requests.update', $others), leaveRequestData($annual))
        ->assertForbidden();

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.cancel', $others))
        ->assertForbidden();

    expect($others->refresh()->status)->toBe('pending');
});

test('a draft or pending request can be cancelled, a decided one cannot', function (string $status, string $expected) {
    $this->user->givePermissionTo('personal.manage');
    $leaveRequest = LeaveRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'leave_type_id' => annualLeave()->id,
        'status' => $status,
    ]);

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.cancel', $leaveRequest));

    expect($leaveRequest->refresh()->status)->toBe($expected);
})->with([
    'draft' => ['draft', 'cancelled'],
    'pending' => ['pending', 'cancelled'],
    'approved' => ['approved', 'approved'],
    'rejected' => ['rejected', 'rejected'],
]);

test('an approver cannot approve a cancelled request', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($annual))
        ->assertSessionHasNoErrors();

    $leaveRequest = LeaveRequest::where('employee_id', $this->employee->id)->sole();

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.cancel', $leaveRequest))
        ->assertSessionHasNoErrors();

    $supervisorUser = User::find($this->supervisor->id);
    $supervisorUser->givePermissionTo(Permission::findOrCreate('leave.approval', 'web'));

    $this->actingAs($supervisorUser)
        ->post(route('leave-approvals.approve', $leaveRequest));

    expect($leaveRequest->refresh()->status)->toBe('cancelled')
        ->and($leaveRequest->leaveApprovals()->where('level', 1)->value('status'))->toBe('pending');
});

test('the reason, address and contact number are required to submit, not for a draft', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();
    $missing = ['reason' => '', 'address_leave' => '', 'contact_leave' => ''];

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($annual, $missing))
        ->assertSessionHasErrors(['reason', 'address_leave', 'contact_leave']);

    $this->actingAs($this->user)
        ->post(route('personal-leave-requests.store'), leaveRequestData($annual, [...$missing, 'action' => 'draft']))
        ->assertSessionHasNoErrors();

    expect(LeaveRequest::sole()->status)->toBe('draft');
});

test('an employee can download their own leave request form, not someone else\'s', function () {
    $this->user->givePermissionTo('personal.manage');
    $annual = annualLeave();
    $own = LeaveRequest::factory()->create(['employee_id' => $this->employee->id, 'leave_type_id' => $annual->id, 'status' => 'pending']);
    $others = LeaveRequest::factory()->create(['leave_type_id' => $annual->id, 'status' => 'pending']);

    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.pdf', $own))
        ->assertOk()
        ->assertHeader('content-type', 'application/pdf')
        ->assertDownload();

    $this->actingAs($this->user)
        ->get(route('personal-leave-requests.pdf', $others))
        ->assertForbidden();
});

test('the leave request form ticks the leave type and each approver\'s decision', function () {
    $annual = annualLeave();
    $leaveRequest = LeaveRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'leave_type_id' => $annual->id,
        'status' => 'pending',
        'reason' => 'Family matters',
        'address_leave' => 'Jl. Limau Manis',
        'contact_leave' => '0812',
    ]);
    $leaveRequest->leaveApprovals()->createMany([
        ['approver_id' => $this->supervisor->id, 'level' => 1, 'status' => 'approved', 'action_date' => now()],
        ['approver_id' => $this->approver->id, 'level' => 2, 'status' => 'pending'],
    ]);

    $html = view('pdf.leave-request-form', app(MakeLeaveRequestForm::class)->data($leaveRequest))->render();
    $rows = collect(explode('</tr>', $html));

    expect($rows->first(fn (string $row): bool => str_contains($row, 'Cuti Tahunan')))->toContain('&#10004;')
        ->and($rows->first(fn (string $row): bool => str_contains($row, 'Cuti Sakit')))->not->toContain('&#10004;')
        ->and($html)->toContain('Siti Supervisor', 'Family matters', 'Jl. Limau Manis', '0812')
        ->and(substr_count($html, '&#10004;'))->toBe(4); // type, supervisor, requester, legend
});

<?php

use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\EquipmentUsage;
use App\Models\Holiday;
use App\Models\Inventory;
use App\Models\Item;
use App\Models\LeaveApproval;
use App\Models\LeaveBalance;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Meeting;
use App\Models\MeetingActionItem;
use App\Models\Permission;
use App\Models\Publication;
use App\Models\Research;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\travelTo;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
    Permission::findOrCreate('dashboard.view', 'web');

    travelTo('2026-11-25 09:00:00');

    $this->leaveType = LeaveType::factory()->create();
});

/**
 * A user who may open the dashboard, plus the given permissions.
 *
 * @param  array<int, string>  $permissions
 */
function dashboardUser(array $permissions = [], ?Employee $employee = null): User
{
    $user = $employee ? User::find($employee->id) : User::factory()->create();

    // EmployeeFactory makes every employee's user a super-admin, which would pass every permission check.
    $user->syncRoles([]);

    foreach ($permissions as $permission) {
        Permission::findOrCreate($permission, 'web');
    }

    $user->givePermissionTo(['dashboard.view', ...$permissions]);

    return $user;
}

test('authorized user can view dashboard', function () {
    actingAs(dashboardUser())
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('dashboard'));
});

test('unauthorized user cannot view dashboard', function () {
    actingAs(User::factory()->create())
        ->get(route('dashboard'))
        ->assertForbidden();
});

test('leaves out every module section the user may not see', function () {
    Holiday::factory()->create(['date' => '2026-11-27', 'name' => 'Faculty Anniversary']);
    Meeting::factory()->create(['status' => 'scheduled', 'meeting_date' => '2026-11-26']);

    actingAs(dashboardUser())
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('myDay', null)
            ->where('pendingActions', null)
            ->where('glance', null)
            ->where('operations', null)
            ->where('academic', null)
            ->where('agenda.roomBookings', null)
            ->has('agenda.items', 1)
            ->where('agenda.items.0.type', 'holiday')
            ->where('agenda.items.0.title', 'Faculty Anniversary'));
});

test('shows the employee their attendance, leave and own pending requests', function () {
    $employee = Employee::factory()->create();
    EmployeeAttendance::factory()->create([
        'employee_id' => $employee->id,
        'date' => '2026-11-25',
        'status' => 'present',
        'check_in' => '2026-11-25 07:45:00',
        'check_out' => null,
    ]);
    LeaveBalance::factory()->create(['leave_type_id' => $this->leaveType->id, 'employee_id' => $employee->id, 'year' => 2026, 'quota' => 12, 'used' => 4, 'remaining' => 8]);
    LeaveBalance::factory()->create(['leave_type_id' => $this->leaveType->id, 'employee_id' => $employee->id, 'year' => 2025]);
    LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id, 'employee_id' => $employee->id, 'status' => 'pending']);
    LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id, 'employee_id' => $employee->id, 'status' => 'rejected']);
    LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id,
        'employee_id' => $employee->id,
        'status' => 'approved',
        'start_date' => '2026-12-01',
        'end_date' => '2026-12-03',
        'total_days' => 3,
    ]);

    actingAs(dashboardUser(employee: $employee))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('myDay.attendance', ['status' => 'present', 'check_in' => '07:45', 'check_out' => null])
            ->has('myDay.leaveBalances', 1)
            ->where('myDay.leaveBalances.0.remaining', 8)
            ->where('myDay.pendingLeaveRequests', 1)
            ->where('myDay.nextLeave.start_date', '2026-12-01')
            ->where('myDay.nextLeave.total_days', 3));
});

test('lists only the open meeting action items assigned to the employee', function () {
    $employee = Employee::factory()->create();
    MeetingActionItem::factory()->create(['assigned_to_id' => $employee->id, 'status' => 'open', 'title' => 'Draft the curriculum memo']);
    MeetingActionItem::factory()->create(['assigned_to_id' => $employee->id, 'status' => 'completed']);
    MeetingActionItem::factory()->create(['status' => 'open']);

    actingAs(dashboardUser(employee: $employee))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('myTasks.actionItems', 1)
            ->where('myTasks.actionItems.0.title', 'Draft the curriculum memo')
            ->where('myTasks.canOpenActionItems', false));
});

test('counts only the queues the user decides on, and only their own leave approvals', function () {
    $approver = Employee::factory()->create();
    $leaveRequest = LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id, 'status' => 'pending']);
    $otherApprover = Employee::factory()->create();

    // LeaveApprovalFactory writes an employee_id column the table does not have, so the rows are created directly.
    foreach ([[$approver, 'pending'], [$approver, 'approved'], [$otherApprover, 'pending']] as $level => [$employee, $status]) {
        LeaveApproval::create(['leave_request_id' => $leaveRequest->id, 'approver_id' => $employee->id, 'level' => $level + 1, 'status' => $status]);
    }

    actingAs(dashboardUser(['leave.approval'], $approver))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('pendingActions', [['key' => 'leave', 'count' => 1]]));
});

test('counts active employees and those on approved leave today', function () {
    $onLeave = Employee::factory()->create(['status' => Employee::STATUS_ACTIVE]);
    Employee::factory()->create(['status' => Employee::STATUS_ACTIVE]);
    Employee::factory()->create(['status' => 0]);
    LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id, 'employee_id' => $onLeave->id, 'status' => 'approved', 'start_date' => '2026-11-24', 'end_date' => '2026-11-26']);
    LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id, 'status' => 'pending', 'start_date' => '2026-11-24', 'end_date' => '2026-11-26']);
    LeaveRequest::factory()->create(['leave_type_id' => $this->leaveType->id, 'status' => 'approved', 'start_date' => '2026-11-26', 'end_date' => '2026-11-27']);

    $activeBefore = Employee::query()->where('status', Employee::STATUS_ACTIVE)->count();

    actingAs(dashboardUser(['hr.view']))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('glance.activeEmployees', $activeBefore)
            ->where('glance.onLeaveToday', 1)
            ->where('glance.ongoingResearch', null));
});

test('puts scheduled meetings of the next 14 days on the agenda', function () {
    Meeting::factory()->create(['status' => 'scheduled', 'meeting_date' => '2026-11-26', 'title' => 'Senate meeting']);
    Meeting::factory()->create(['status' => 'scheduled', 'meeting_date' => '2026-12-10']);
    Meeting::factory()->create(['status' => 'cancelled', 'meeting_date' => '2026-11-26']);
    Meeting::factory()->create(['status' => 'scheduled', 'meeting_date' => '2026-11-24']);

    actingAs(dashboardUser(['meeting.view']))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('agenda.items', 1)
            ->where('agenda.items.0.type', 'meeting')
            ->where('agenda.items.0.title', 'Senate meeting'));
});

test('alerts about items below their minimum stock and overdue equipment loans', function () {
    $low = Item::factory()->create(['name' => 'A4 Paper', 'minimal_quantity' => 10]);
    Inventory::factory()->create(['item_id' => $low->id, 'quantity' => 3]);
    Inventory::factory()->create(['item_id' => $low->id, 'quantity' => 4]);
    $stocked = Item::factory()->create(['minimal_quantity' => 5]);
    Inventory::factory()->create(['item_id' => $stocked->id, 'quantity' => 5]);
    Item::factory()->create(['minimal_quantity' => 0]);

    EquipmentUsage::factory()->create(['status' => 'borrowed', 'planned_return_date' => '2026-11-20 17:00:00']);
    EquipmentUsage::factory()->create(['status' => 'borrowed', 'planned_return_date' => '2026-11-30 17:00:00']);
    EquipmentUsage::factory()->create(['status' => 'returned', 'planned_return_date' => '2026-11-20 17:00:00']);

    actingAs(dashboardUser(['inventory.manage', 'equipment.manage']))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('operations.lowStock.total', 1)
            ->where('operations.lowStock.items.0.name', 'A4 Paper')
            ->where('operations.lowStock.items.0.quantity', 7)
            ->where('operations.overdueLoans.total', 1)
            ->where('operations.overdueLoans.items.0.planned_return_date', '2026-11-20')
            ->where('operations.maintenanceInProgress.rooms', null));
});

test('counts publications per year for the last five years and research by status', function () {
    Publication::factory()->create(['research_id' => null, 'publication_date' => '2026-03-01']);
    Publication::factory()->create(['research_id' => null, 'publication_date' => '2026-07-01']);
    Publication::factory()->create(['research_id' => null, 'publication_date' => '2023-05-01']);
    Publication::factory()->create(['research_id' => null, 'publication_date' => '2021-12-31']);
    Research::factory()->create(['status' => 'ongoing']);
    Research::factory()->create(['status' => 'completed']);

    actingAs(dashboardUser(['publication.view', 'research.view']))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('academic.publicationsByYear', [
                ['year' => 2022, 'count' => 0],
                ['year' => 2023, 'count' => 1],
                ['year' => 2024, 'count' => 0],
                ['year' => 2025, 'count' => 0],
                ['year' => 2026, 'count' => 2],
            ])
            ->where('academic.research', ['proposed' => 0, 'ongoing' => 1, 'completed' => 1])
            ->where('academic.communityService', null));
});

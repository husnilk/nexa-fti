<?php

namespace App\Http\Controllers;

use App\Models\CommitteeTask;
use App\Models\CommunityService;
use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\EquipmentMaintenanceRequest;
use App\Models\EquipmentUsage;
use App\Models\Event;
use App\Models\Holiday;
use App\Models\InventoryRequest;
use App\Models\Item;
use App\Models\LeaveApproval;
use App\Models\LeaveBalance;
use App\Models\LeaveRequest;
use App\Models\Meeting;
use App\Models\MeetingActionItem;
use App\Models\OvertimeRequest;
use App\Models\Publication;
use App\Models\Research;
use App\Models\Room;
use App\Models\RoomMaintenanceRequest;
use App\Models\RoomUsage;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The dashboard. Every section is built only for users allowed to see the module
 * behind it, and is null otherwise so the page leaves it out.
 */
class DashboardController extends Controller
{
    /** How many days ahead the agenda looks. */
    private const AGENDA_DAYS = 14;

    /** How many years the publications chart covers, ending with this year. */
    private const PUBLICATION_YEARS = 5;

    public function __invoke(): Response
    {
        /** @var User $user */
        $user = request()->user();
        $employee = $user->employee;
        $today = Carbon::today();

        return Inertia::render('dashboard', [
            'today' => $today->toDateString(),
            'myDay' => $employee ? $this->myDay($employee, $today) : null,
            'pendingActions' => $this->pendingActions($user, $employee),
            'myTasks' => $this->myTasks($user, $employee),
            'glance' => $this->glance($user, $today),
            'agenda' => $this->agenda($user, $today),
            'operations' => $this->operations($user),
            'academic' => $this->academic($user, $today),
        ]);
    }

    /**
     * Today's attendance, this year's leave balances and the user's own open requests.
     *
     * @return array<string, mixed>
     */
    private function myDay(Employee $employee, Carbon $today): array
    {
        $attendance = EmployeeAttendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('date', $today)
            ->first(['status', 'check_in', 'check_out']);

        $myDay = [
            'attendance' => $attendance ? [
                'status' => $attendance->status,
                'check_in' => $attendance->check_in ? Carbon::parse($attendance->check_in)->format('H:i') : null,
                'check_out' => $attendance->check_out ? Carbon::parse($attendance->check_out)->format('H:i') : null,
            ] : null,
            'leaveBalances' => LeaveBalance::query()
                ->where('employee_id', $employee->id)
                ->where('year', $today->year)
                ->with('leaveType:id,name')
                ->get(['id', 'leave_type_id', 'quota', 'used', 'remaining'])
                ->map(fn (LeaveBalance $balance): array => [
                    'id' => $balance->id,
                    'leave_type' => $balance->leaveType?->name,
                    'quota' => $balance->quota,
                    'used' => $balance->used,
                    'remaining' => $balance->remaining,
                ]),
            'pendingLeaveRequests' => LeaveRequest::query()
                ->where('employee_id', $employee->id)
                ->where('status', 'pending')
                ->count(),
            'pendingOvertimeRequests' => OvertimeRequest::query()
                ->where('submitted_by', $employee->id)
                ->whereIn('status', ['draft', 'pending'])
                ->count(),
            'nextLeave' => LeaveRequest::query()
                ->where('employee_id', $employee->id)
                ->where('status', 'approved')
                ->whereDate('end_date', '>=', $today)
                ->with('leaveType:id,name')
                ->orderBy('start_date')
                ->first(['id', 'leave_type_id', 'start_date', 'end_date', 'total_days']),
        ];

        $nextLeave = $myDay['nextLeave'];
        $myDay['nextLeave'] = $nextLeave ? [
            'leave_type' => $nextLeave->leaveType?->name,
            'start_date' => Carbon::parse($nextLeave->start_date)->toDateString(),
            'end_date' => Carbon::parse($nextLeave->end_date)->toDateString(),
            'total_days' => $nextLeave->total_days,
        ] : null;

        return $myDay;
    }

    /**
     * The number of requests waiting for the user's decision, one entry per queue
     * the user may act on. Null when the user may act on none.
     *
     * @return array<int, array{key: string, count: int}>|null
     */
    private function pendingActions(User $user, ?Employee $employee): ?array
    {
        $queues = [
            'leave' => fn (): int => $employee
                ? LeaveApproval::query()
                    ->where('approver_id', $employee->id)
                    ->where('status', 'pending')
                    ->whereHas('leaveRequest', fn ($query) => $query->where('status', LeaveRequest::STATUS_PENDING))
                    ->count()
                : 0,
            'overtime' => fn (): int => OvertimeRequest::query()->where('status', 'pending')->count(),
            'room-bookings' => fn (): int => RoomUsage::query()->awaitingApprovalFrom($user)->count(),
            'inventory-requests' => fn (): int => InventoryRequest::query()->where('status', 'pending')->count(),
            'equipment-loans' => fn (): int => EquipmentUsage::query()->where('status', 'requested')->count(),
            'room-maintenance' => fn (): int => RoomMaintenanceRequest::query()->where('status', 'reported')->count(),
            'equipment-maintenance' => fn (): int => EquipmentMaintenanceRequest::query()->where('status', 'open')->count(),
        ];

        $permissions = [
            'leave' => 'leave.approval',
            'overtime' => 'overtime.approval',
            'room-bookings' => 'room.approval',
            'inventory-requests' => 'inventory.approval',
            'equipment-loans' => 'equipment.manage',
            'room-maintenance' => 'maintenance.manage',
            'equipment-maintenance' => 'equipment.manage',
        ];

        $actions = [];

        foreach ($queues as $key => $count) {
            if ($user->can($permissions[$key]) || ($key === 'room-bookings' && $this->isResponsibleForARoom($user))) {
                $actions[] = ['key' => $key, 'count' => $count()];
            }
        }

        return $actions === [] ? null : $actions;
    }

    private function isResponsibleForARoom(User $user): bool
    {
        return Room::query()->where('responsible_employee_id', $user->id)->exists();
    }

    /**
     * Open committee tasks and meeting action items assigned to the user, soonest
     * due first.
     *
     * @return array<string, mixed>
     */
    private function myTasks(User $user, ?Employee $employee): array
    {
        $openStatuses = ['open', 'in_progress'];

        return [
            'committeeTasks' => CommitteeTask::query()
                ->whereIn('status', $openStatuses)
                ->whereHas('assignedTo', fn ($query) => $query->where('user_id', $user->id))
                ->with('committee:id,name')
                ->orderByRaw('due_date is null')
                ->orderBy('due_date')
                ->limit(6)
                ->get(['id', 'committee_id', 'title', 'due_date', 'priority', 'status'])
                ->map(fn (CommitteeTask $task): array => [
                    'id' => $task->id,
                    'committee_id' => $task->committee_id,
                    'title' => $task->title,
                    'context' => $task->committee?->name,
                    'due_date' => $task->due_date?->toDateString(),
                    'status' => $task->status,
                ]),
            'actionItems' => $employee
                ? MeetingActionItem::query()
                    ->whereIn('status', $openStatuses)
                    ->where('assigned_to_id', $employee->id)
                    ->with('meeting:id,title')
                    ->orderByRaw('due_date is null')
                    ->orderBy('due_date')
                    ->limit(6)
                    ->get(['id', 'meeting_id', 'title', 'due_date', 'status'])
                    ->map(fn (MeetingActionItem $item): array => [
                        'id' => $item->id,
                        'meeting_id' => $item->meeting_id,
                        'title' => $item->title,
                        'context' => $item->meeting?->title,
                        'due_date' => $item->due_date?->toDateString(),
                        'status' => $item->status,
                    ])
                : [],
            'canOpenCommitteeTasks' => $user->can('committee.view'),
            'canOpenActionItems' => $user->canAny(['meeting.view', 'meeting.manage']),
        ];
    }

    /**
     * Headline figures for the faculty. Null when the user may see none of them.
     *
     * @return array<string, int|null>|null
     */
    private function glance(User $user, Carbon $today): ?array
    {
        $glance = [
            'activeEmployees' => null,
            'lecturers' => null,
            'staff' => null,
            'onLeaveToday' => null,
            'ongoingResearch' => null,
            'publicationsThisYear' => null,
        ];

        if ($user->can('hr.view')) {
            $active = Employee::query()->where('status', Employee::STATUS_ACTIVE);

            $glance['activeEmployees'] = (clone $active)->count();
            $glance['lecturers'] = (clone $active)->has('lecturer')->count();
            $glance['staff'] = (clone $active)->has('staff')->count();
            $glance['onLeaveToday'] = LeaveRequest::query()
                ->where('status', 'approved')
                ->whereDate('start_date', '<=', $today)
                ->whereDate('end_date', '>=', $today)
                ->distinct()
                ->count('employee_id');
        }

        if ($user->can('research.view')) {
            $glance['ongoingResearch'] = Research::query()->where('status', 'ongoing')->count();
        }

        if ($user->can('publication.view')) {
            $glance['publicationsThisYear'] = Publication::query()->whereYear('publication_date', $today->year)->count();
        }

        return array_filter($glance, fn (?int $value): bool => $value !== null) === [] ? null : $glance;
    }

    /**
     * Meetings, events and holidays in the coming days, and today's approved room
     * bookings, for the modules the user may see.
     *
     * @return array<string, mixed>
     */
    private function agenda(User $user, Carbon $today): array
    {
        $until = $today->copy()->addDays(self::AGENDA_DAYS);
        $items = collect();

        if ($user->canAny(['meeting.view', 'meeting.manage'])) {
            $items = $items->concat(Meeting::query()
                ->where('status', 'scheduled')
                ->whereDate('meeting_date', '>=', $today)
                ->whereDate('meeting_date', '<=', $until)
                ->with('room:id,name')
                ->get(['id', 'title', 'meeting_date', 'start_time', 'meeting_type', 'room_id'])
                ->map(fn (Meeting $meeting): array => [
                    'type' => 'meeting',
                    'id' => $meeting->id,
                    'title' => $meeting->title,
                    'date' => Carbon::parse($meeting->meeting_date)->toDateString(),
                    'time' => $meeting->start_time ? Carbon::parse($meeting->start_time)->format('H:i') : null,
                    'place' => $meeting->room?->name ?? ($meeting->meeting_type === 'online' ? __('Online') : null),
                ]));
        }

        if ($user->canAny(['event.view', 'event.manage'])) {
            $items = $items->concat(Event::query()
                ->whereIn('status', ['published', 'ongoing'])
                ->whereDate('start_date', '<=', $until)
                ->whereDate('end_date', '>=', $today)
                ->get(['id', 'title', 'start_date', 'start_time', 'venue', 'delivery_mode'])
                ->map(fn (Event $event): array => [
                    'type' => 'event',
                    'id' => $event->id,
                    'title' => $event->title,
                    'date' => max(Carbon::parse($event->start_date)->toDateString(), $today->toDateString()),
                    'time' => $event->start_time ? Carbon::parse($event->start_time)->format('H:i') : null,
                    'place' => $event->venue ?? ($event->delivery_mode === 'online' ? __('Online') : null),
                ]));
        }

        $items = $items->concat(Holiday::query()
            ->whereDate('date', '>=', $today)
            ->whereDate('date', '<=', $until)
            ->get(['id', 'name', 'date'])
            ->map(fn (Holiday $holiday): array => [
                'type' => 'holiday',
                'id' => $holiday->id,
                'title' => $holiday->name,
                'date' => Carbon::parse($holiday->date)->toDateString(),
                'time' => null,
                'place' => null,
            ]));

        return [
            'days' => self::AGENDA_DAYS,
            'items' => $items->sortBy(fn (array $item): string => $item['date'].' '.($item['time'] ?? '00:00'))->values(),
            'roomBookings' => $user->can('room.view')
                ? RoomUsage::query()
                    ->where('status', 'approved')
                    ->whereDate('date', $today)
                    ->with('room:id,name')
                    ->orderBy('start_time')
                    ->get(['id', 'room_id', 'date', 'start_time', 'end_time', 'purpose'])
                    ->map(fn (RoomUsage $usage): array => [
                        'id' => $usage->id,
                        'room' => $usage->room?->name,
                        'start' => $usage->start_time,
                        'end' => $usage->end_time,
                        'purpose' => $usage->purpose,
                    ])
                : null,
        ];
    }

    /**
     * Items running low, equipment loans past their return date and maintenance
     * in progress. Null when the user manages none of these.
     *
     * @return array<string, mixed>|null
     */
    private function operations(User $user): ?array
    {
        $operations = [
            'lowStock' => null,
            'overdueLoans' => null,
            'maintenanceInProgress' => null,
        ];

        if ($user->can('inventory.manage')) {
            $lowStock = Item::query()
                ->where('minimal_quantity', '>', 0)
                ->whereRaw('(select coalesce(sum(quantity), 0) from inventories where inventories.item_id = items.id) < items.minimal_quantity');

            $operations['lowStock'] = [
                'total' => (clone $lowStock)->count(),
                'items' => $lowStock
                    ->withSum('inventories', 'quantity')
                    ->orderBy('name')
                    ->limit(5)
                    ->get(['id', 'name', 'unit', 'minimal_quantity'])
                    ->map(fn (Item $item): array => [
                        'id' => $item->id,
                        'name' => $item->name,
                        'unit' => $item->unit,
                        'quantity' => (int) $item->inventories_sum_quantity,
                        'minimal_quantity' => $item->minimal_quantity,
                    ]),
            ];
        }

        if ($user->can('equipment.manage')) {
            $overdue = EquipmentUsage::query()->overdue();

            $operations['overdueLoans'] = [
                'total' => (clone $overdue)->count(),
                'items' => $overdue
                    ->with(['equipment:id,equipment_number', 'borrower:id,name'])
                    ->orderBy('planned_return_date')
                    ->limit(5)
                    ->get(['id', 'equipment_id', 'borrower_id', 'planned_return_date'])
                    ->map(fn (EquipmentUsage $usage): array => [
                        'id' => $usage->id,
                        'equipment' => $usage->equipment?->equipment_number,
                        'borrower' => $usage->borrower?->name,
                        'planned_return_date' => Carbon::parse($usage->planned_return_date)->toDateString(),
                    ]),
            ];
        }

        $canRoomMaintenance = $user->can('maintenance.manage');
        $canEquipmentMaintenance = $user->can('equipment.manage');

        if ($canRoomMaintenance || $canEquipmentMaintenance) {
            $operations['maintenanceInProgress'] = [
                'rooms' => $canRoomMaintenance
                    ? RoomMaintenanceRequest::query()->whereIn('status', ['accepted', 'in_progress'])->count()
                    : null,
                'equipment' => $canEquipmentMaintenance
                    ? EquipmentMaintenanceRequest::query()->where('status', 'in_progress')->count()
                    : null,
            ];
        }

        return array_filter($operations) === [] ? null : $operations;
    }

    /**
     * Publications per year and research / community service by status. Null when
     * the user may see none of them.
     *
     * @return array<string, mixed>|null
     */
    private function academic(User $user, Carbon $today): ?array
    {
        $academic = [
            'publicationsByYear' => null,
            'research' => null,
            'communityService' => null,
        ];

        if ($user->can('publication.view')) {
            $firstYear = $today->year - self::PUBLICATION_YEARS + 1;
            $counts = Publication::query()
                ->whereDate('publication_date', '>=', Carbon::create($firstYear))
                ->pluck('publication_date')
                ->countBy(fn ($date): int => Carbon::parse($date)->year);

            $academic['publicationsByYear'] = collect(range($firstYear, $today->year))
                ->map(fn (int $year): array => ['year' => $year, 'count' => $counts->get($year, 0)]);
        }

        $statuses = ['proposed', 'ongoing', 'completed'];

        if ($user->can('research.view')) {
            $academic['research'] = $this->countByStatus(Research::query(), $statuses);
        }

        if ($user->can('community_service.view')) {
            $academic['communityService'] = $this->countByStatus(CommunityService::query(), $statuses);
        }

        return array_filter($academic) === [] ? null : $academic;
    }

    /**
     * @param  Builder<Model>  $query
     * @param  array<int, string>  $statuses
     * @return array<string, int>
     */
    private function countByStatus(Builder $query, array $statuses): array
    {
        $counts = $query->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');

        return collect($statuses)->mapWithKeys(fn (string $status): array => [$status => (int) $counts->get($status, 0)])->all();
    }
}

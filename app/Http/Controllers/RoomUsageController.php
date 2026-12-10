<?php

namespace App\Http\Controllers;

use App\Http\Requests\RoomUsageStoreRequest;
use App\Models\Employee;
use App\Models\Room;
use App\Models\RoomUsage;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RoomUsageController extends Controller
{
    /** The statuses a booking can have, in the order the filter lists them. */
    private const STATUSES = ['requested', 'approved', 'rejected', 'completed', 'cancelled'];

    /**
     * Room bookings, latest first. Users who only hold room.request see their
     * own and those for the rooms they are responsible for; room.view,
     * room.manage and room.approval see everyone's. Searchable by purpose,
     * room or requester and filterable by status (including the bookings
     * awaiting the user's approval) and room.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', RoomUsage::class);

        $user = $request->user();
        $seesAll = $user->hasAnyPermission(['room.view', 'room.manage', 'room.approval']) || $user->hasRole('super-admin');
        $isResponsible = Room::query()->where('responsible_employee_id', $user->id)->exists();
        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), [...self::STATUSES, 'awaiting'], true) ? $request->query('status') : '';
        $room = (string) $request->query('room', '');

        $visible = fn (): Builder => RoomUsage::query()
            ->when(! $seesAll, fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('user_id', $user->id)
                ->orWhereHas('room', fn (Builder $room) => $room->where('responsible_employee_id', $user->id))));

        $usages = $visible()
            ->with(['room:id,name,code,responsible_employee_id', 'user:id,name,email', 'approvedBy:id,name'])
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('purpose', 'like', "%{$search}%")
                ->orWhereHas('room', fn (Builder $query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%"))
                ->orWhereHas('user', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status === 'awaiting', fn (Builder $query) => $query->awaitingApprovalFrom($user))
            ->when(! in_array($status, ['', 'awaiting'], true), fn (Builder $query) => $query->where('status', $status))
            ->when($room !== '', fn (Builder $query) => $query->where('room_id', $room))
            ->orderByDesc('date')
            ->orderByDesc('start_time')
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (RoomUsage $usage): RoomUsage => $usage->setAttribute(
                'can_approve',
                $usage->status === 'requested' && $user->can('approve', $usage),
            ));

        $today = today()->toDateString();
        $canBookForOthers = $user->can('room.manage');

        return Inertia::render('room-usages/index', [
            'roomUsages' => $usages,
            'summary' => [
                'pending' => $visible()->where('status', 'requested')->count(),
                'upcoming' => $visible()->where('status', 'approved')->whereDate('date', '>=', $today)->count(),
                'today' => $visible()->where('status', 'approved')->whereDate('date', $today)->count(),
                'rejected' => $visible()->where('status', 'rejected')->count(),
                'awaiting' => RoomUsage::query()->awaitingApprovalFrom($user)->count(),
            ],
            'rooms' => $this->bookableRooms(),
            'requesters' => $canBookForOthers
                ? Employee::query()
                    ->where('status', Employee::STATUS_ACTIVE)
                    ->orderBy('name')
                    ->get(['id', 'name', 'emp_number'])
                : [],
            'canSeeAll' => $seesAll || $isResponsible,
            'isApprover' => $isResponsible || $user->can('room.approval'),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'room' => $room, 'per_page' => $perPage],
        ]);
    }

    /**
     * Request a booking. Room managers may request it for another employee;
     * everyone else requests for themselves. It is refused when it overlaps
     * a booking already approved for the same room.
     */
    public function store(RoomUsageStoreRequest $request): RedirectResponse
    {
        Gate::authorize('create', RoomUsage::class);

        $this->ensureNoApprovedOverlap($request->room_id, $request->date, $request->start_time, $request->end_time);

        RoomUsage::create([
            'room_id' => $request->room_id,
            'user_id' => $request->validated('user_id') ?? $request->user()->id,
            'date' => $request->date,
            'start_time' => $request->start_time,
            'end_time' => $request->end_time,
            'purpose' => $request->purpose,
            'status' => 'requested',
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room usage proposed successfully.')]);

        return back();
    }

    /**
     * A booking with its room and requester, the other approved bookings that
     * overlap it, and what the signed-in user may do with it.
     */
    public function show(Request $request, RoomUsage $room_usage): Response
    {
        Gate::authorize('view', $room_usage);

        $user = $request->user();

        return Inertia::render('room-usages/show', [
            'roomUsage' => $room_usage->load([
                'room' => fn ($query) => $query->with(['building:id,name', 'responsibleEmployee:id,name']),
                'user:id,name,email',
                'approvedBy:id,name',
            ]),
            'conflicts' => $this->overlapping($room_usage->room_id, $room_usage->date, $room_usage->start_time, $room_usage->end_time)
                ->whereKeyNot($room_usage->id)
                ->with('user:id,name')
                ->orderBy('start_time')
                ->get(),
            'can' => [
                'approve' => $room_usage->status === 'requested' && $user->can('approve', $room_usage),
                'delete' => $room_usage->status === 'requested' && $user->can('delete', $room_usage),
            ],
        ]);
    }

    public function destroy(RoomUsage $room_usage): RedirectResponse
    {
        Gate::authorize('delete', $room_usage);

        if ($room_usage->status !== 'requested') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only pending requests can be deleted.')]);

            return back();
        }

        $room_usage->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room usage proposal deleted successfully.')]);

        return redirect()->route('room-usages.index');
    }

    /**
     * Approve a pending booking, unless another approved booking already holds
     * the room for any part of that time. Only the room's responsible
     * employee decides, or anyone with room.approval when the room has none.
     */
    public function approve(Request $request, RoomUsage $room_usage): RedirectResponse
    {
        Gate::authorize('approve', $room_usage);

        if ($room_usage->status !== 'requested') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only pending requests can be approved or rejected.')]);

            return back();
        }

        $clash = $this->overlapping($room_usage->room_id, $room_usage->date, $room_usage->start_time, $room_usage->end_time)
            ->whereKeyNot($room_usage->id)
            ->exists();

        if ($clash) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('The room is already booked for part of this time. Reject this request or the other booking first.')]);

            return back();
        }

        $room_usage->update([
            'status' => 'approved',
            'approved_by_id' => $request->user()->id,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room usage approved.')]);

        return back();
    }

    public function reject(Request $request, RoomUsage $room_usage): RedirectResponse
    {
        Gate::authorize('approve', $room_usage);

        if ($room_usage->status !== 'requested') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only pending requests can be approved or rejected.')]);

            return back();
        }

        $room_usage->update([
            'status' => 'rejected',
            'approved_by_id' => $request->user()->id,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room usage rejected.')]);

        return back();
    }

    public function report(Request $request): Response
    {
        $rooms = $this->bookableRooms();
        $selectedRoomId = $request->query('room_id', $rooms->first()?->id);
        $usages = [];

        if ($selectedRoomId) {
            $usages = RoomUsage::with(['user:id,name'])
                ->where('room_id', $selectedRoomId)
                ->whereIn('status', ['approved', 'completed'])
                ->get();
        }

        return Inertia::render('room-usages/report', [
            'rooms' => $rooms,
            'selectedRoomId' => $selectedRoomId,
            'usages' => $usages,
        ]);
    }

    /**
     * Public rooms, which are the ones that can be booked.
     *
     * @return Collection<int, Room>
     */
    private function bookableRooms(): Collection
    {
        return Room::query()
            ->where('is_public', true)
            ->with('building:id,name')
            ->orderBy('name')
            ->get(['id', 'name', 'code', 'capacity', 'building_id']);
    }

    /**
     * Approved bookings of a room on the given date that overlap the given
     * hours. Times are stored as "H:i:s", so they compare as strings.
     *
     * @return Builder<RoomUsage>
     */
    private function overlapping(string $roomId, mixed $date, string $start, string $end): Builder
    {
        return RoomUsage::query()
            ->where('room_id', $roomId)
            ->where('status', 'approved')
            ->whereDate('date', Carbon::parse($date)->toDateString())
            ->where('start_time', '<', Carbon::parse($end)->format('H:i:s'))
            ->where('end_time', '>', Carbon::parse($start)->format('H:i:s'));
    }

    private function ensureNoApprovedOverlap(string $roomId, string $date, string $start, string $end): void
    {
        if ($this->overlapping($roomId, $date, $start, $end)->exists()) {
            throw ValidationException::withMessages([
                'start_time' => __('The room is already booked for part of this time.'),
            ]);
        }
    }
}

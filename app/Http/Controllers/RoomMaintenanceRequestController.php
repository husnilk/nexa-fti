<?php

namespace App\Http\Controllers;

use App\Http\Requests\RoomMaintenanceRequestStoreRequest;
use App\Models\Room;
use App\Models\RoomMaintenanceRequest;
use App\Models\RoomMaintenanceRequestLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class RoomMaintenanceRequestController extends Controller
{
    /** The statuses a request moves through, in the order the filter lists them. */
    private const STATUSES = ['reported', 'accepted', 'in_progress', 'resolved', 'verified', 'rejected'];

    /**
     * Maintenance requests, newest first. Reporters see their own; holders of
     * maintenance.view or room.approval see everyone's. Searchable by issue or
     * room and filterable by status and room.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $seesAll = $user->can('maintenance.view') || $user->can('room.approval');
        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';
        $room = (string) $request->query('room', '');

        $visible = fn (): Builder => RoomMaintenanceRequest::query()
            ->when(! $seesAll, fn (Builder $query) => $query->where('reported_by_id', $user->id));

        $requests = $visible()
            ->with(['room:id,name,code', 'reportedBy:id,name'])
            ->withCount('roomMaintenanceRequestLogs')
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('issue_description', 'like', "%{$search}%")
                ->orWhereHas('room', fn (Builder $query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%"))))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->when($room !== '', fn (Builder $query) => $query->where('room_id', $room))
            ->latest('reported_at')
            ->paginate($perPage)
            ->withQueryString();

        $counts = $visible()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('room-maintenance-requests/index', [
            'requests' => $requests,
            'summary' => [
                'reported' => (int) $counts->get('reported', 0),
                'in_progress' => (int) $counts->get('accepted', 0) + (int) $counts->get('in_progress', 0),
                'resolved' => (int) $counts->get('resolved', 0),
                'verified' => (int) $counts->get('verified', 0),
            ],
            'rooms' => Room::query()->with('building:id,name')->orderBy('name')->get(['id', 'name', 'code', 'building_id']),
            'canSeeAll' => $seesAll,
            'currentEmployeeId' => $user->id,
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'room' => $room, 'per_page' => $perPage],
        ]);
    }

    public function store(RoomMaintenanceRequestStoreRequest $request): RedirectResponse
    {
        Gate::authorize('create', RoomMaintenanceRequest::class);

        $maintenanceRequest = RoomMaintenanceRequest::create([
            'room_id' => $request->room_id,
            'reported_by_id' => $request->user()->id,
            'issue_description' => $request->issue_description,
            'status' => 'reported',
            'reported_at' => now(),
        ]);

        if ($request->hasFile('photo')) {
            $path = $request->file('photo')->store('room-maintenance', 'public');
            $maintenanceRequest->roomMaintenanceRequestFiles()->create([
                'file' => $path,
                'description' => 'Room maintenance request photo',
            ]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Maintenance request submitted.')]);

        return back();
    }

    /**
     * A request with its room, reporter, photos and progress log, and what the
     * signed-in user may do with it next.
     */
    public function show(Request $request, RoomMaintenanceRequest $room_maintenance_request): Response
    {
        Gate::authorize('view', $room_maintenance_request);

        $user = $request->user();
        $status = $room_maintenance_request->status;

        return Inertia::render('room-maintenance-requests/show', [
            'maintenanceRequest' => $room_maintenance_request->load([
                'room' => fn ($query) => $query->with('building:id,name'),
                'reportedBy:id,name,emp_number',
                'roomMaintenanceRequestLogs' => fn ($query) => $query->with('loggedBy:id,name', 'verifiedBy:id,name')->orderByDesc('logged_at'),
                'roomMaintenanceRequestFiles',
            ]),
            'can' => [
                'respond' => $status === 'reported' && $user->can('respond', RoomMaintenanceRequest::class),
                'addLog' => $user->can('addLog', $room_maintenance_request),
                'verify' => $user->can('verify', $room_maintenance_request),
                'delete' => $user->can('delete', $room_maintenance_request),
            ],
        ]);
    }

    /** Accept or reject a newly reported request. */
    public function respond(Request $request, RoomMaintenanceRequest $room_maintenance_request): RedirectResponse
    {
        Gate::authorize('respond', RoomMaintenanceRequest::class);

        $request->validate([
            'status' => ['required', 'in:accepted,rejected'],
        ]);

        if ($room_maintenance_request->status !== 'reported') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only newly reported requests can be accepted or rejected.')]);

            return back();
        }

        $room_maintenance_request->update([
            'status' => $request->status,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => $request->status === 'accepted'
            ? __('Maintenance request accepted.')
            : __('Maintenance request rejected.')]);

        return back();
    }

    public function addLog(Request $request, RoomMaintenanceRequest $room_maintenance_request): RedirectResponse
    {
        Gate::authorize('addLog', $room_maintenance_request);

        $request->validate([
            'log' => ['required', 'string'],
            'status' => ['required', 'in:in_progress,resolved'],
        ]);

        DB::transaction(function () use ($request, $room_maintenance_request) {
            RoomMaintenanceRequestLog::create([
                'room_maintenance_request_id' => $room_maintenance_request->id,
                'log' => $request->log,
                'logged_by_id' => $request->user()->id,
                'logged_at' => now(),
                'status' => $request->status,
            ]);

            $room_maintenance_request->update([
                'status' => $request->status,
                'resolved_at' => $request->status === 'resolved' ? now() : null,
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Log added and status updated.')]);

        return back();
    }

    public function verify(Request $request, RoomMaintenanceRequest $room_maintenance_request): RedirectResponse
    {
        Gate::authorize('verify', $room_maintenance_request);

        DB::transaction(function () use ($request, $room_maintenance_request) {
            $room_maintenance_request->update([
                'status' => 'verified',
                'resolved_at' => $room_maintenance_request->resolved_at ?? now(),
            ]);

            $room_maintenance_request->roomMaintenanceRequestLogs()->latest('logged_at')->first()?->update([
                'status' => 'verified',
                'verified_by_id' => $request->user()->id,
                'verified_at' => now(),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Maintenance verified and completed.')]);

        return back();
    }

    /** Delete a request along with its uploaded photos. */
    public function destroy(RoomMaintenanceRequest $room_maintenance_request): RedirectResponse
    {
        Gate::authorize('delete', $room_maintenance_request);

        foreach ($room_maintenance_request->roomMaintenanceRequestFiles as $file) {
            if ($file->file) {
                Storage::disk('public')->delete($file->file);
            }
        }

        $room_maintenance_request->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Maintenance request deleted.')]);

        return redirect()->route('room-maintenance-requests.index');
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\RoomStoreRequest;
use App\Http\Requests\RoomUpdateRequest;
use App\Models\Asset;
use App\Models\Building;
use App\Models\Employee;
use App\Models\Room;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class RoomController extends Controller
{
    /** The asset statuses a room can have, in the order the filter lists them. */
    private const STATUSES = ['available', 'in_use', 'maintenance', 'retired'];

    /**
     * Rooms by building and name, searchable by name, code or building and
     * filterable by building and status, with the options the room form needs.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('room.view');

        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';
        $building = (string) $request->query('building', '');

        $rooms = Room::query()
            ->with(['building:id,name,code', 'responsibleEmployee:id,name', 'asset'])
            ->withCount(['roomUsages', 'roomMaintenanceRequests'])
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('code', 'like', "%{$search}%")
                ->orWhereHas('building', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status !== '', fn (Builder $query) => $query->whereHas('asset', fn (Builder $query) => $query->where('status', $status)))
            ->when($building !== '', fn (Builder $query) => $query->where('building_id', $building))
            ->orderBy(Building::select('name')->whereColumn('buildings.id', 'rooms.building_id'))
            ->orderBy('name')
            ->paginate($perPage)
            ->withQueryString();

        $statusCounts = Asset::query()
            ->where('type', 'room')
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('rooms/index', [
            'rooms' => $rooms,
            'summary' => [
                'total' => Room::query()->count(),
                'available' => (int) $statusCounts->get('available', 0),
                'maintenance' => (int) $statusCounts->get('maintenance', 0),
                'capacity' => (int) Room::query()->sum('capacity'),
            ],
            ...$this->formOptions(),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'building' => $building, 'per_page' => $perPage],
        ]);
    }

    public function store(RoomStoreRequest $request): RedirectResponse
    {
        DB::transaction(function () use ($request) {
            $asset = Asset::create([
                'name' => $request->asset_name,
                'code' => $request->asset_code,
                'type' => 'room',
                'acquisition_type' => $request->acquisition_type,
                'acquisition_date' => $request->acquisition_date,
                'acquisition_cost' => $request->acquisition_cost,
                'condition' => $request->condition,
                'status' => $request->status,
            ]);

            Room::create([
                'id' => $asset->id,
                'building_id' => $request->building_id,
                'name' => $request->name,
                'code' => $request->code,
                'floor' => $request->floor,
                'capacity' => $request->capacity,
                'is_public' => $request->is_public,
                'responsible_employee_id' => $request->responsible_employee_id,
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room created successfully.')]);

        return back();
    }

    /**
     * A room with its building, its asset record and how much it has been used,
     * plus what the edit form needs.
     */
    public function show(Room $room): Response
    {
        Gate::authorize('room.view');

        return Inertia::render('rooms/show', [
            'room' => $room
                ->load(['building:id,name,code', 'responsibleEmployee:id,name,emp_number', 'asset'])
                ->loadCount(['roomUsages', 'roomMaintenanceRequests']),
            ...$this->formOptions(),
        ]);
    }

    public function update(RoomUpdateRequest $request, Room $room): RedirectResponse
    {
        DB::transaction(function () use ($request, $room) {
            $room->asset->update([
                'name' => $request->asset_name,
                'code' => $request->asset_code,
                'acquisition_type' => $request->acquisition_type,
                'acquisition_date' => $request->acquisition_date,
                'acquisition_cost' => $request->acquisition_cost,
                'condition' => $request->condition,
                'status' => $request->status,
            ]);

            $room->update([
                'building_id' => $request->building_id,
                'name' => $request->name,
                'code' => $request->code,
                'floor' => $request->floor,
                'capacity' => $request->capacity,
                'is_public' => $request->is_public,
                'responsible_employee_id' => $request->responsible_employee_id,
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room updated successfully.')]);

        return back();
    }

    /**
     * Delete a room with its asset record. A room that has bookings or
     * maintenance requests is refused, since deleting it would erase them too;
     * retire it instead.
     */
    public function destroy(Room $room): RedirectResponse
    {
        Gate::authorize('room.manage');

        if ($room->roomUsages()->exists() || $room->roomMaintenanceRequests()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This room has bookings or maintenance requests and cannot be deleted. Set its status to Retired instead.')]);

            return back();
        }

        DB::transaction(function () use ($room) {
            $asset = $room->asset;
            $room->delete();
            $asset?->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room deleted successfully.')]);

        return redirect()->route('rooms.index');
    }

    /**
     * Buildings and active employees for the room form.
     *
     * @return array{buildings: Collection<int, Building>, employees: Collection<int, Employee>}
     */
    private function formOptions(): array
    {
        return [
            'buildings' => Building::query()->orderBy('name')->get(['id', 'name', 'code']),
            'employees' => Employee::query()
                ->where('status', Employee::STATUS_ACTIVE)
                ->orderBy('name')
                ->get(['id', 'name', 'emp_number']),
        ];
    }
}

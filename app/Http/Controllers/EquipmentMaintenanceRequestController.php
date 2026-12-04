<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ActsAsEmployee;
use App\Http\Requests\EquipmentMaintenanceRequestStoreRequest;
use App\Http\Requests\EquipmentMaintenanceRequestUpdateRequest;
use App\Models\Equipment;
use App\Models\EquipmentMaintenanceRequest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class EquipmentMaintenanceRequestController extends Controller
{
    use ActsAsEmployee;

    /**
     * The statuses a request moves through, in the order the filter lists them.
     *
     * @var list<string>
     */
    public const STATUSES = ['open', 'in_progress', 'resolved', 'closed', 'rejected'];

    /**
     * @var list<string>
     */
    public const PRIORITIES = ['low', 'medium', 'high'];

    /**
     * Maintenance requests, newest first. Reporters see their own; maintenance
     * and equipment managers see everyone's. Searchable by problem, equipment
     * or reporter and filterable by status and priority.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', EquipmentMaintenanceRequest::class);

        $user = $request->user();
        $seesAll = $user->can('viewEvery', EquipmentMaintenanceRequest::class);
        $search = trim((string) $request->query('search', ''));
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';
        $priority = in_array($request->query('priority'), self::PRIORITIES, true) ? $request->query('priority') : '';
        $perPage = $this->perPage($request);

        $visible = fn (): Builder => EquipmentMaintenanceRequest::query()
            ->when(! $seesAll, fn (Builder $query) => $query->where('reported_by_id', $user->id));

        $requests = $visible()
            ->with(['equipment:id,equipment_model_id,equipment_number,serial_number', 'equipment.equipmentModel:id,brand,model_name', 'reportedByEmployee:id,name'])
            ->withCount('equipmentMaintenanceActivities')
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('problem_description', 'like', "%{$search}%")
                ->orWhereHas('reportedByEmployee', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))
                ->orWhereHas('equipment', fn (Builder $query) => $query
                    ->where('equipment_number', 'like', "%{$search}%")
                    ->orWhere('serial_number', 'like', "%{$search}%")
                    ->orWhereHas('equipmentModel', fn (Builder $query) => $query
                        ->where('model_name', 'like', "%{$search}%")
                        ->orWhere('brand', 'like', "%{$search}%")))))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->when($priority !== '', fn (Builder $query) => $query->where('priority', $priority))
            ->latest()
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (EquipmentMaintenanceRequest $maintenanceRequest) => $maintenanceRequest->setAttribute('can', [
                'update' => $user->can('update', $maintenanceRequest),
                'respond' => $user->can('respond', $maintenanceRequest),
                'verify' => $user->can('verify', $maintenanceRequest),
                'delete' => $user->can('delete', $maintenanceRequest),
            ]));

        $counts = $visible()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('equipment/maintenance-requests/index', [
            'requests' => $requests,
            'summary' => [
                'open' => (int) $counts->get('open', 0),
                'in_progress' => (int) $counts->get('in_progress', 0),
                'resolved' => (int) $counts->get('resolved', 0),
                'closed' => (int) $counts->get('closed', 0),
            ],
            'equipmentOptions' => $this->equipmentOptions(),
            'canSeeAll' => $seesAll,
            'canReport' => $user->can('create', EquipmentMaintenanceRequest::class),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'priority' => $priority, 'per_page' => $perPage],
        ]);
    }

    public function store(EquipmentMaintenanceRequestStoreRequest $request): RedirectResponse
    {
        Gate::authorize('create', EquipmentMaintenanceRequest::class);

        $reporterId = $this->requireActingEmployeeId($request, 'equipment_id');

        EquipmentMaintenanceRequest::create([
            'equipment_id' => $request->validated('equipment_id'),
            'reported_by' => $reporterId,
            'reported_by_id' => $reporterId,
            'report_date' => now(),
            'problem_description' => $request->validated('problem_description'),
            'priority' => $request->validated('priority'),
            'status' => 'open',
            'photo' => $request->file('photo')?->store('equipment-maintenance', 'public'),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Maintenance request submitted.')]);

        return back();
    }

    /**
     * A request with its equipment, reporter and work log, and what the
     * signed-in user may do with it next.
     */
    public function show(Request $request, EquipmentMaintenanceRequest $equipment_maintenance_request): Response
    {
        Gate::authorize('view', $equipment_maintenance_request);

        $user = $request->user();

        return Inertia::render('equipment/maintenance-requests/show', [
            'maintenanceRequest' => $equipment_maintenance_request->load([
                'equipment:id,equipment_model_id,equipment_number,serial_number,condition,status',
                'equipment.equipmentModel:id,brand,model_name',
                'reportedByEmployee:id,name,emp_number',
                'equipmentMaintenanceActivities' => fn ($query) => $query->orderByDesc('activity_date'),
            ]),
            'equipmentOptions' => $user->can('update', $equipment_maintenance_request) ? $this->equipmentOptions() : [],
            'can' => [
                'update' => $user->can('update', $equipment_maintenance_request),
                'respond' => $user->can('respond', $equipment_maintenance_request),
                'addActivity' => $user->can('addActivity', $equipment_maintenance_request),
                'verify' => $user->can('verify', $equipment_maintenance_request),
                'delete' => $user->can('delete', $equipment_maintenance_request),
                'viewEquipment' => $user->can('equipment.view'),
            ],
        ]);
    }

    /**
     * Change what was reported while nobody has responded yet.
     */
    public function update(EquipmentMaintenanceRequestUpdateRequest $request, EquipmentMaintenanceRequest $equipment_maintenance_request): RedirectResponse
    {
        Gate::authorize('update', $equipment_maintenance_request);

        $photo = $equipment_maintenance_request->photo;

        if ($request->hasFile('photo')) {
            $this->deletePhoto($photo);
            $photo = $request->file('photo')->store('equipment-maintenance', 'public');
        } elseif ($request->boolean('remove_photo')) {
            $this->deletePhoto($photo);
            $photo = null;
        }

        $equipment_maintenance_request->update([
            'equipment_id' => $request->validated('equipment_id'),
            'problem_description' => $request->validated('problem_description'),
            'priority' => $request->validated('priority'),
            'photo' => $photo,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Maintenance request updated successfully.')]);

        return back();
    }

    /**
     * Start work on a newly reported request, or turn it down with a reason.
     */
    public function respond(Request $request, EquipmentMaintenanceRequest $equipment_maintenance_request): RedirectResponse
    {
        Gate::authorize('manage', EquipmentMaintenanceRequest::class);

        $validated = $request->validate([
            'status' => ['required', Rule::in(['in_progress', 'rejected'])],
            'notes' => [Rule::requiredIf($request->input('status') === 'rejected'), 'nullable', 'string', 'max:2000'],
            'estimated_cost' => ['nullable', 'numeric', 'min:0', 'max:999999999999.99'],
        ]);

        if ($equipment_maintenance_request->status !== 'open') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only open requests can be started or rejected.')]);

            return back();
        }

        $accepted = $validated['status'] === 'in_progress';

        $equipment_maintenance_request->update([
            'status' => $validated['status'],
            'notes' => $validated['notes'] ?? null,
            'estimated_cost' => $accepted ? ($validated['estimated_cost'] ?? null) : null,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => $accepted
            ? __('Maintenance started.')
            : __('Maintenance request rejected.')]);

        return back();
    }

    /**
     * Log work done on a request and move it on; the actual cost is the sum of the logged costs.
     */
    public function addActivity(Request $request, EquipmentMaintenanceRequest $equipment_maintenance_request): RedirectResponse
    {
        Gate::authorize('manage', EquipmentMaintenanceRequest::class);

        $validated = $request->validate([
            'description' => ['required', 'string', 'max:5000'],
            'status' => ['required', Rule::in(['in_progress', 'resolved'])],
            'cost' => ['nullable', 'numeric', 'min:0', 'max:999999999999.99'],
        ]);

        if ($equipment_maintenance_request->status !== 'in_progress') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Work can only be logged while maintenance is in progress.')]);

            return back();
        }

        DB::transaction(function () use ($request, $validated, $equipment_maintenance_request) {
            $equipment_maintenance_request->equipmentMaintenanceActivities()->create([
                'description' => $validated['description'],
                'activity_date' => now(),
                'status' => $validated['status'],
                'cost' => $validated['cost'] ?? 0,
                'performed_by' => $request->user()->name,
            ]);

            $equipment_maintenance_request->update([
                'status' => $validated['status'],
                'actual_cost' => $equipment_maintenance_request->equipmentMaintenanceActivities()->sum('cost'),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => $validated['status'] === 'resolved'
            ? __('Work logged and the request marked as resolved.')
            : __('Work logged.')]);

        return back();
    }

    /**
     * The reporter confirms the fix, which closes the request.
     */
    public function verify(Request $request, EquipmentMaintenanceRequest $equipment_maintenance_request): RedirectResponse
    {
        Gate::authorize('verify', $equipment_maintenance_request);

        $equipment_maintenance_request->update(['status' => 'closed']);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Maintenance verified and closed.')]);

        return back();
    }

    /**
     * Delete a request along with its work log and photo.
     */
    public function destroy(EquipmentMaintenanceRequest $equipment_maintenance_request): RedirectResponse
    {
        Gate::authorize('delete', $equipment_maintenance_request);

        DB::transaction(function () use ($equipment_maintenance_request) {
            $equipment_maintenance_request->equipmentMaintenanceActivities()->delete();
            $equipment_maintenance_request->delete();
        });

        $this->deletePhoto($equipment_maintenance_request->photo);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Maintenance request deleted.')]);

        return to_route('equipment-maintenance-requests.index');
    }

    private function deletePhoto(?string $path): void
    {
        if ($path) {
            Storage::disk('public')->delete($path);
        }
    }

    /**
     * Equipment a problem can be reported for: everything not yet disposed.
     *
     * @return Collection<int, array{id: string, equipment_number: string, serial_number: ?string, model: ?string}>
     */
    private function equipmentOptions(): Collection
    {
        return Equipment::query()
            ->with('equipmentModel:id,brand,model_name')
            ->where('status', '!=', 'disposed')
            ->orderBy('equipment_number')
            ->get(['id', 'equipment_model_id', 'equipment_number', 'serial_number'])
            ->map(fn (Equipment $equipment): array => [
                'id' => $equipment->id,
                'equipment_number' => $equipment->equipment_number,
                'serial_number' => $equipment->serial_number,
                'model' => $equipment->equipmentModel
                    ? trim($equipment->equipmentModel->brand.' '.$equipment->equipmentModel->model_name)
                    : null,
            ]);
    }
}

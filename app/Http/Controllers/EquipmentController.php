<?php

namespace App\Http\Controllers;

use App\Http\Requests\EquipmentStoreRequest;
use App\Http\Requests\EquipmentUpdateRequest;
use App\Models\Equipment;
use App\Models\EquipmentCategory;
use App\Models\EquipmentModel;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class EquipmentController extends Controller
{
    /**
     * How many history records the detail page lists per kind.
     */
    private const HISTORY_LIMIT = 8;

    /**
     * Equipment units by number, filtered by search, status, condition and
     * category.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = in_array($request->input('status'), Equipment::STATUSES, true) ? $request->input('status') : '';
        $condition = in_array($request->input('condition'), Equipment::CONDITIONS, true) ? $request->input('condition') : '';
        $category = (string) $request->input('category', '');
        $perPage = $this->perPage($request);

        $equipment = Equipment::query()
            ->with('equipmentModel:id,equipment_category_id,brand,model_name', 'equipmentModel.equipmentCategory:id,name')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('equipment_number', 'like', "%{$search}%")
                ->orWhere('serial_number', 'like', "%{$search}%")
                ->orWhereHas('equipmentModel', fn ($query) => $query
                    ->where('model_name', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%"))))
            ->when($status !== '', fn ($query) => $query->where('status', $status))
            ->when($condition !== '', fn ($query) => $query->where('condition', $condition))
            ->when($category !== '', fn ($query) => $query->whereHas(
                'equipmentModel',
                fn ($query) => $query->where('equipment_category_id', $category),
            ))
            ->orderBy('equipment_number')
            ->paginate($perPage)
            ->withQueryString();

        $byStatus = Equipment::query()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');

        return Inertia::render('equipment/index', [
            'equipment' => $equipment,
            'summary' => [
                'total' => (int) $byStatus->sum(),
                'available' => (int) ($byStatus['available'] ?? 0),
                'in_use' => (int) ($byStatus['in_use'] ?? 0),
                'maintenance' => (int) ($byStatus['maintenance'] ?? 0),
                'disposed' => (int) ($byStatus['disposed'] ?? 0),
            ],
            'equipmentModels' => $this->modelOptions(),
            'categories' => EquipmentCategory::query()->orderBy('name')->get(['id', 'name']),
            'statuses' => Equipment::STATUSES,
            'conditions' => Equipment::CONDITIONS,
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'condition' => $condition,
                'category' => $category,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(EquipmentStoreRequest $request): RedirectResponse
    {
        Equipment::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment created successfully.')]);

        return back();
    }

    /**
     * One unit with its model, who or where it is now, and its latest
     * distributions, loans and maintenance requests.
     */
    public function show(Request $request, Equipment $equipment): Response
    {
        $equipment->load('equipmentModel.equipmentCategory:id,name');

        $distributions = $equipment->equipmentDistributions()
            ->with('employee:id,name', 'room:id,name,code')
            ->latest('assigned_date')
            ->latest()
            ->limit(self::HISTORY_LIMIT)
            ->get();

        return Inertia::render('equipment/show', [
            'equipment' => $equipment,
            'currentDistribution' => $equipment->equipmentDistributions()
                ->with('employee:id,name', 'room:id,name,code')
                ->where('status', 'accepted')
                ->whereNull('returned_date')
                ->latest('assigned_date')
                ->first(),
            'distributions' => $distributions,
            'usages' => $equipment->equipmentUsages()
                ->with('borrower:id,name')
                ->latest('planned_start_date')
                ->limit(self::HISTORY_LIMIT)
                ->get(),
            'maintenanceRequests' => $equipment->equipmentMaintenanceRequests()
                ->with('reportedByEmployee:id,name')
                ->latest('report_date')
                ->limit(self::HISTORY_LIMIT)
                ->get(),
            'counts' => [
                'distributions' => $equipment->equipmentDistributions()->count(),
                'usages' => $equipment->equipmentUsages()->count(),
                'maintenance_requests' => $equipment->equipmentMaintenanceRequests()->count(),
            ],
            'equipmentModels' => $this->modelOptions(),
            'statuses' => Equipment::STATUSES,
            'conditions' => Equipment::CONDITIONS,
        ]);
    }

    public function update(EquipmentUpdateRequest $request, Equipment $equipment): RedirectResponse
    {
        $equipment->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment updated successfully.')]);

        return back();
    }

    /**
     * Units with distribution, loan, maintenance or other records are kept
     * so that history stays intact.
     */
    public function destroy(Request $request, Equipment $equipment): RedirectResponse
    {
        if ($equipment->hasRecords()) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => __('This equipment has distribution, loan or maintenance records and cannot be deleted. Mark it as disposed instead.'),
            ]);

            return back();
        }

        $equipment->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment deleted successfully.')]);

        return to_route('equipment.index');
    }

    /**
     * Models to choose from in the equipment form.
     *
     * @return Collection<int, EquipmentModel>
     */
    private function modelOptions(): Collection
    {
        return EquipmentModel::query()
            ->orderBy('brand')
            ->orderBy('model_name')
            ->get(['id', 'brand', 'model_name', 'default_useful_life']);
    }
}

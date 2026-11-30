<?php

namespace App\Http\Controllers;

use App\Http\Requests\EquipmentModelStoreRequest;
use App\Http\Requests\EquipmentModelUpdateRequest;
use App\Models\Equipment;
use App\Models\EquipmentCategory;
use App\Models\EquipmentModel;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class EquipmentModelController extends Controller
{
    /**
     * Models by brand and name with how many units each has, filtered by
     * search and category.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $category = (string) $request->input('category', '');
        $perPage = $this->perPage($request);

        $equipmentModels = EquipmentModel::query()
            ->with('equipmentCategory:id,name')
            ->withCount('equipment')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('model_name', 'like', "%{$search}%")
                ->orWhere('brand', 'like', "%{$search}%")
                ->orWhere('manufacturer', 'like', "%{$search}%")))
            ->when($category !== '', fn ($query) => $query->where('equipment_category_id', $category))
            ->orderBy('brand')
            ->orderBy('model_name')
            ->paginate($perPage)
            ->withQueryString();

        return Inertia::render('equipment/models/index', [
            'equipmentModels' => $equipmentModels,
            'summary' => [
                'total' => EquipmentModel::count(),
                'categories' => EquipmentCategory::count(),
                'units' => Equipment::count(),
                'without_units' => EquipmentModel::query()->doesntHave('equipment')->count(),
            ],
            'categories' => $this->categoryOptions(),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'category' => $category,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(EquipmentModelStoreRequest $request): RedirectResponse
    {
        EquipmentModel::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment model created successfully.')]);

        return back();
    }

    /**
     * A model with its category and every unit of it.
     */
    public function show(Request $request, EquipmentModel $equipmentModel): Response
    {
        $equipmentModel->load('equipmentCategory:id,name');

        $units = $equipmentModel->equipment()
            ->orderBy('equipment_number')
            ->get(['id', 'equipment_model_id', 'equipment_number', 'serial_number', 'condition', 'status', 'acquisition_date']);

        return Inertia::render('equipment/models/show', [
            'equipmentModel' => $equipmentModel,
            'units' => $units,
            'unitSummary' => [
                'total' => $units->count(),
                'available' => $units->where('status', 'available')->count(),
                'in_use' => $units->where('status', 'in_use')->count(),
                'maintenance' => $units->where('status', 'maintenance')->count(),
            ],
            'categories' => $this->categoryOptions(),
        ]);
    }

    public function update(EquipmentModelUpdateRequest $request, EquipmentModel $equipmentModel): RedirectResponse
    {
        $equipmentModel->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment model updated successfully.')]);

        return back();
    }

    /**
     * Models that still have units or procurement lines are kept.
     */
    public function destroy(Request $request, EquipmentModel $equipmentModel): RedirectResponse
    {
        if ($equipmentModel->equipment()->exists() || $equipmentModel->equipmentProcurementItems()->exists()) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => __('This model still has equipment units or procurement records and cannot be deleted.'),
            ]);

            return back();
        }

        $equipmentModel->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment model deleted successfully.')]);

        return to_route('equipment-models.index');
    }

    /**
     * Categories to choose from in the filter and the model form.
     *
     * @return Collection<int, EquipmentCategory>
     */
    private function categoryOptions(): Collection
    {
        return EquipmentCategory::query()->orderBy('name')->get(['id', 'name']);
    }
}

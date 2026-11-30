<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ActsAsEmployee;
use App\Http\Requests\EquipmentProcurementStoreRequest;
use App\Http\Requests\EquipmentProcurementUpdateRequest;
use App\Models\EquipmentModel;
use App\Models\EquipmentProcurement;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class EquipmentProcurementController extends Controller
{
    use ActsAsEmployee;

    /**
     * Every status a procurement moves through.
     *
     * @var list<string>
     */
    public const STATUSES = ['draft', 'pending', 'approved', 'rejected', 'completed', 'cancelled'];

    /**
     * Statuses in which a procurement can still be changed or cancelled.
     *
     * @var list<string>
     */
    public const EDITABLE_STATUSES = ['draft', 'pending'];

    /**
     * Statuses in which a procurement can be deleted: nothing has been approved or received yet.
     *
     * @var list<string>
     */
    public const DELETABLE_STATUSES = ['draft', 'pending', 'cancelled'];

    /**
     * Procurement requests, newest first, searchable by number, title,
     * requester or equipment model and filterable by status.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';
        $perPage = $this->perPage($request);
        $mayManage = $request->user()->can('equipment.manage');

        $procurements = EquipmentProcurement::query()
            ->with(['requester:id,name,emp_number', 'equipmentProcurementItems.equipmentModel:id,brand,model_name'])
            ->withCount('equipmentProcurementItems')
            ->withSum('equipmentProcurementItems', 'quantity')
            ->addSelect(['estimated_total' => DB::table('equipment_procurement_items')
                ->selectRaw('coalesce(sum(quantity * coalesce(estimated_unit_price, 0)), 0)')
                ->whereColumn('equipment_procurement_id', 'equipment_procurements.id')])
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('procurement_number', 'like', "%{$search}%")
                ->orWhere('title', 'like', "%{$search}%")
                ->orWhereHas('requester', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))
                ->orWhereHas('equipmentProcurementItems', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->latest('request_date')
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $counts = EquipmentProcurement::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('equipment/procurements/index', [
            'procurements' => $procurements,
            'summary' => [
                'total' => (int) $counts->sum(),
                'pending' => (int) $counts->get('pending', 0),
                'approved' => (int) $counts->get('approved', 0),
                'completed' => (int) $counts->get('completed', 0),
            ],
            'modelOptions' => $mayManage ? $this->modelOptions() : [],
            'canManage' => $mayManage,
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'per_page' => $perPage],
        ]);
    }

    public function store(EquipmentProcurementStoreRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $requesterId = $this->requireActingEmployeeId($request, 'title');

        DB::transaction(function () use ($validated, $requesterId) {
            $procurement = EquipmentProcurement::create([
                'procurement_number' => $this->nextNumber(),
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'request_date' => $validated['request_date'],
                'requested_by' => $requesterId,
                'status' => $validated['status'],
            ]);

            $procurement->equipmentProcurementItems()->createMany($this->itemLines($validated['items']));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => $validated['status'] === 'draft'
            ? __('Procurement saved as a draft.')
            : __('Procurement request submitted.')]);

        return back();
    }

    /**
     * A procurement with its item lines, approval decisions and the receipts recorded against it.
     */
    public function show(Request $request, EquipmentProcurement $equipmentProcurement): Response
    {
        $mayManage = $request->user()->can('equipment.manage');

        return Inertia::render('equipment/procurements/show', [
            'procurement' => $equipmentProcurement->load([
                'requester:id,name,emp_number',
                'approver:id,name,emp_number',
                'equipmentProcurementItems.equipmentModel:id,brand,model_name',
                'equipmentProcurementApprovals' => fn ($query) => $query->latest('approved_at'),
                'equipmentProcurementApprovals.approver:id,name,emp_number',
                'equipmentReceipts' => fn ($query) => $query->withCount('equipmentReceiptItems')->latest('receipt_date'),
            ]),
            'modelOptions' => $mayManage && in_array($equipmentProcurement->status, self::EDITABLE_STATUSES, true)
                ? $this->modelOptions()
                : [],
            'canManage' => $mayManage,
        ]);
    }

    public function update(EquipmentProcurementUpdateRequest $request, EquipmentProcurement $equipmentProcurement): RedirectResponse
    {
        if (! in_array($equipmentProcurement->status, self::EDITABLE_STATUSES, true)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only draft or pending procurements can be changed.')]);

            return back();
        }

        $validated = $request->validated();

        DB::transaction(function () use ($validated, $equipmentProcurement) {
            $equipmentProcurement->update([
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'request_date' => $validated['request_date'],
                'status' => $validated['status'],
            ]);

            $equipmentProcurement->equipmentProcurementItems()->delete();
            $equipmentProcurement->equipmentProcurementItems()->createMany($this->itemLines($validated['items']));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Procurement updated successfully.')]);

        return back();
    }

    public function destroy(EquipmentProcurement $equipmentProcurement): RedirectResponse
    {
        if (! in_array($equipmentProcurement->status, self::DELETABLE_STATUSES, true) || $equipmentProcurement->equipmentReceipts()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only draft, pending or cancelled procurements can be deleted.')]);

            return back();
        }

        DB::transaction(function () use ($equipmentProcurement) {
            $equipmentProcurement->equipmentProcurementApprovals()->delete();
            $equipmentProcurement->equipmentProcurementItems()->delete();
            $equipmentProcurement->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Procurement deleted successfully.')]);

        return to_route('equipment-procurements.index');
    }

    public function cancel(EquipmentProcurement $equipmentProcurement): RedirectResponse
    {
        if (! in_array($equipmentProcurement->status, self::EDITABLE_STATUSES, true)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only draft or pending procurements can be cancelled.')]);

            return back();
        }

        $equipmentProcurement->update(['status' => 'cancelled']);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Procurement cancelled.')]);

        return back();
    }

    public function approve(Request $request, EquipmentProcurement $equipmentProcurement): RedirectResponse
    {
        return $this->decide($request, $equipmentProcurement, 'approved');
    }

    public function reject(Request $request, EquipmentProcurement $equipmentProcurement): RedirectResponse
    {
        return $this->decide($request, $equipmentProcurement, 'rejected');
    }

    /**
     * Record an approval or rejection of a pending procurement by the signed-in employee.
     */
    private function decide(Request $request, EquipmentProcurement $procurement, string $decision): RedirectResponse
    {
        $validated = $request->validate([
            'notes' => [$decision === 'rejected' ? 'required' : 'nullable', 'string', 'max:2000'],
        ]);

        if ($procurement->status !== 'pending') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only pending procurements can be approved or rejected.')]);

            return back();
        }

        $approverId = $this->actingEmployeeId($request);

        if ($approverId === null) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Your account is not linked to an employee record, so it cannot approve or reject.')]);

            return back();
        }

        DB::transaction(function () use ($procurement, $decision, $approverId, $validated) {
            $procurement->update([
                'status' => $decision,
                'approved_by' => $decision === 'approved' ? $approverId : null,
                'approved_at' => $decision === 'approved' ? now() : null,
            ]);

            $procurement->equipmentProcurementApprovals()->create([
                'approver_id' => $approverId,
                'level' => 1,
                'status' => $decision,
                'notes' => $validated['notes'] ?? null,
                'approved_at' => now(),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => $decision === 'approved'
            ? __('Procurement approved.')
            : __('Procurement rejected.')]);

        return back();
    }

    /**
     * The next procurement number for the year, e.g. PRC-2026-0007.
     */
    private function nextNumber(): string
    {
        $stem = 'PRC-'.now()->format('Y').'-';

        $last = EquipmentProcurement::query()
            ->where('procurement_number', 'like', $stem.'%')
            ->pluck('procurement_number')
            ->map(fn (string $number): int => (int) substr($number, strlen($stem)))
            ->max() ?? 0;

        return $stem.str_pad((string) ($last + 1), 4, '0', STR_PAD_LEFT);
    }

    /**
     * The validated lines ready to be saved, each named after its equipment model.
     *
     * @param  list<array{equipment_model_id: string, quantity: int, estimated_unit_price?: float|string|null, specification?: string|null}>  $items
     * @return list<array<string, mixed>>
     */
    private function itemLines(array $items): array
    {
        $names = EquipmentModel::query()
            ->whereKey(array_column($items, 'equipment_model_id'))
            ->get(['id', 'brand', 'model_name'])
            ->mapWithKeys(fn (EquipmentModel $model): array => [$model->id => trim($model->brand.' '.$model->model_name)]);

        return array_map(fn (array $line): array => [
            'equipment_model_id' => $line['equipment_model_id'],
            'name' => $names[$line['equipment_model_id']] ?? '',
            'quantity' => (int) $line['quantity'],
            'estimated_unit_price' => $line['estimated_unit_price'] ?? null,
            'specification' => $line['specification'] ?? null,
        ], $items);
    }

    /**
     * The equipment models a procurement line can ask for.
     *
     * @return Collection<int, array{id: string, name: string, category: ?string}>
     */
    private function modelOptions(): Collection
    {
        return EquipmentModel::query()
            ->with('equipmentCategory:id,name')
            ->orderBy('brand')
            ->orderBy('model_name')
            ->get(['id', 'equipment_category_id', 'brand', 'model_name'])
            ->map(fn (EquipmentModel $model): array => [
                'id' => $model->id,
                'name' => trim($model->brand.' '.$model->model_name),
                'category' => $model->equipmentCategory?->name,
            ]);
    }
}

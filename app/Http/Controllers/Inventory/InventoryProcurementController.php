<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Inventory\Concerns\HandlesInventoryWorkflow;
use App\Models\Employee;
use App\Models\InventoryProcurement;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class InventoryProcurementController extends Controller
{
    use HandlesInventoryWorkflow;

    /**
     * Every status a procurement moves through.
     *
     * @var list<string>
     */
    public const STATUSES = ['draft', 'submitted', 'approved', 'rejected'];

    /**
     * Statuses in which a procurement can still be changed or withdrawn.
     *
     * @var list<string>
     */
    public const EDITABLE_STATUSES = ['draft', 'submitted'];

    public function __construct()
    {
        $this->middleware('permission:inventory.procurement|inventory.approval|inventory.receipt')->only(['index', 'show']);
        $this->middleware('permission:inventory.procurement')->only(['create', 'store', 'update', 'destroy']);
        $this->middleware('permission:inventory.approval')->only(['approve', 'reject']);
    }

    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = in_array($request->input('status'), self::STATUSES, true) ? $request->input('status') : '';
        $perPage = $this->perPage($request);

        $procurements = InventoryProcurement::query()
            ->with(['createdBy:id,name,emp_number', 'inventoryProcurementItems.item:id,name,code,unit'])
            ->withCount(['inventoryProcurementItems', 'inventoryReceipts'])
            ->withSum('inventoryProcurementItems', 'quantity')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('request_number', 'like', "%{$search}%")
                ->orWhere('title', 'like', "%{$search}%")
                ->orWhereHas('createdBy', fn ($query) => $query->where('name', 'like', "%{$search}%"))
                ->orWhereHas('inventoryProcurementItems.item', fn ($query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status !== '', fn ($query) => $query->where('status', $status))
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $counts = InventoryProcurement::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('inventory/procurements/index', [
            'procurements' => $procurements,
            'summary' => [
                'total' => (int) $counts->sum(),
                'draft' => (int) ($counts['draft'] ?? 0),
                'submitted' => (int) ($counts['submitted'] ?? 0),
                'approved' => (int) ($counts['approved'] ?? 0),
                'rejected' => (int) ($counts['rejected'] ?? 0),
            ],
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'per_page' => $perPage,
            ],
            ...$this->formOptions($request),
        ]);
    }

    /**
     * The form lives in a pop-up on the list; old links to the create page open it there.
     */
    public function create(): RedirectResponse
    {
        return to_route('inventory-procurements.index', ['create' => 1]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateProcurement($request);
        $creatorId = $this->resolveFiler($request, $validated['created_by'] ?? null, 'created_by');

        DB::transaction(function () use ($validated, $creatorId) {
            $procurement = InventoryProcurement::create([
                'request_number' => $this->nextNumber(InventoryProcurement::class, 'PROC'),
                'title' => $validated['title'],
                'status' => $validated['status'],
                'created_by' => $creatorId,
                'created_by_id' => $creatorId,
            ]);

            $procurement->inventoryProcurementItems()->createMany($this->itemLines($validated['items']));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => $validated['status'] === 'draft'
            ? __('Procurement saved as a draft.')
            : __('Procurement request submitted.')]);

        return back();
    }

    public function show(Request $request, InventoryProcurement $inventoryProcurement): Response
    {
        $inventoryProcurement->load([
            'createdBy:id,name,emp_number',
            'inventoryProcurementItems.item:id,name,code,unit',
            'inventoryProcurementApprovals' => fn ($query) => $query->latest('approved_at'),
            'inventoryProcurementApprovals.approver:id,name,emp_number',
            'inventoryReceipts' => fn ($query) => $query->latest('receipt_date'),
            'inventoryReceipts.receivedBy:id,name',
            'inventoryReceipts.warehouse:id,name',
        ]);

        return Inertia::render('inventory/procurements/show', [
            'procurement' => $inventoryProcurement,
            ...$this->formOptions($request),
        ]);
    }

    public function update(Request $request, InventoryProcurement $inventoryProcurement): RedirectResponse
    {
        if (! in_array($inventoryProcurement->status, self::EDITABLE_STATUSES, true)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only draft or submitted procurements can be changed.')]);

            return back();
        }

        $validated = $this->validateProcurement($request);
        $creatorId = $this->resolveFiler($request, $validated['created_by'] ?? $inventoryProcurement->created_by, 'created_by');

        DB::transaction(function () use ($validated, $creatorId, $inventoryProcurement) {
            $inventoryProcurement->update([
                'title' => $validated['title'],
                'status' => $validated['status'],
                'created_by' => $creatorId,
                'created_by_id' => $creatorId,
            ]);

            $inventoryProcurement->inventoryProcurementItems()->delete();
            $inventoryProcurement->inventoryProcurementItems()->createMany($this->itemLines($validated['items']));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Procurement updated successfully.')]);

        return back();
    }

    public function destroy(InventoryProcurement $inventoryProcurement): RedirectResponse
    {
        if (! in_array($inventoryProcurement->status, self::EDITABLE_STATUSES, true)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only draft or submitted procurements can be deleted.')]);

            return back();
        }

        DB::transaction(function () use ($inventoryProcurement) {
            $inventoryProcurement->inventoryProcurementApprovals()->delete();
            $inventoryProcurement->inventoryProcurementItems()->delete();
            $inventoryProcurement->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Procurement deleted successfully.')]);

        return to_route('inventory-procurements.index');
    }

    public function approve(Request $request, InventoryProcurement $inventoryProcurement): RedirectResponse
    {
        return $this->decide($request, $inventoryProcurement, 'approved');
    }

    public function reject(Request $request, InventoryProcurement $inventoryProcurement): RedirectResponse
    {
        return $this->decide($request, $inventoryProcurement, 'rejected');
    }

    /**
     * Record an approval or rejection of a submitted procurement by the signed-in employee.
     */
    private function decide(Request $request, InventoryProcurement $procurement, string $decision): RedirectResponse
    {
        $validated = $request->validate([
            'notes' => [$decision === 'rejected' ? 'required' : 'nullable', 'string', 'max:2000'],
        ]);

        if ($procurement->status !== 'submitted') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only submitted procurements can be approved or rejected.')]);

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
                'approved_at' => $decision === 'approved' ? now() : null,
            ]);

            $procurement->inventoryProcurementApprovals()->create([
                'approver_id' => $approverId,
                'approver_id_id' => $approverId,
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
     * @return array{title: string, status: string, created_by?: string|null, items: list<array{item_id: string, quantity: int}>}
     */
    private function validateProcurement(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'status' => ['required', Rule::in(self::EDITABLE_STATUSES)],
            'created_by' => ['nullable', 'string', Rule::exists(Employee::class, 'id')],
            ...$this->itemRules(),
        ], $this->itemMessages());
    }
}

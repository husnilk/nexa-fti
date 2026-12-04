<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Inventory\Concerns\HandlesInventoryWorkflow;
use App\Models\Employee;
use App\Models\InventoryRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class InventoryRequestController extends Controller
{
    use HandlesInventoryWorkflow;

    /**
     * Every status a request moves through.
     *
     * @var list<string>
     */
    public const STATUSES = ['pending', 'approved', 'rejected', 'fulfilled'];

    public function __construct()
    {
        $this->middleware('permission:inventory.request|inventory.approval|inventory.issue')->only(['index', 'show']);
        $this->middleware('permission:inventory.request|inventory.approval')->only(['create', 'store', 'update', 'destroy']);
        $this->middleware('permission:inventory.approval')->only(['approve', 'reject']);
    }

    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = in_array($request->input('status'), self::STATUSES, true) ? $request->input('status') : '';
        $perPage = $this->perPage($request);
        $seesAll = $this->seesAllRequests($request->user());
        $employeeId = $this->actingEmployeeId($request);

        /** @var callable(Builder<InventoryRequest>): void $visible */
        $visible = fn (Builder $query) => $query->when(! $seesAll, fn ($query) => $query->where('employee_id', $employeeId));

        $requests = InventoryRequest::query()
            ->tap($visible)
            ->with(['employee:id,name,emp_number', 'inventoryRequestItems.item:id,name,code,unit'])
            ->withCount(['inventoryRequestItems', 'inventoryIssues'])
            ->withSum('inventoryRequestItems', 'quantity')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('request_number', 'like', "%{$search}%")
                ->orWhereHas('employee', fn ($query) => $query->where('name', 'like', "%{$search}%"))
                ->orWhereHas('inventoryRequestItems.item', fn ($query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status !== '', fn ($query) => $query->where('status', $status))
            ->latest('request_date')
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $counts = InventoryRequest::query()
            ->tap($visible)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('inventory/requests/index', [
            'requests' => $requests,
            'summary' => [
                'total' => (int) $counts->sum(),
                'pending' => (int) ($counts['pending'] ?? 0),
                'approved' => (int) ($counts['approved'] ?? 0),
                'rejected' => (int) ($counts['rejected'] ?? 0),
                'fulfilled' => (int) ($counts['fulfilled'] ?? 0),
            ],
            'seesAll' => $seesAll,
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'per_page' => $perPage,
            ],
            ...$this->formOptions($request, $this->mayFileForOthers($request->user())),
        ]);
    }

    /**
     * The form lives in a pop-up on the list; old links to the create page open it there.
     */
    public function create(): RedirectResponse
    {
        return to_route('inventory-requests.index', ['create' => 1]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateRequest($request);
        $employeeId = $this->resolveFiler($request, $validated['employee_id'] ?? null, 'employee_id', $this->mayFileForOthers($request->user()));

        DB::transaction(function () use ($validated, $employeeId) {
            $inventoryRequest = InventoryRequest::create([
                'request_number' => $this->nextNumber(InventoryRequest::class, 'REQ'),
                'employee_id' => $employeeId,
                'request_date' => now()->toDateString(),
                'status' => 'pending',
            ]);

            $inventoryRequest->inventoryRequestItems()->createMany($this->itemLines($validated['items'], withSpecification: true));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Inventory request submitted.')]);

        return back();
    }

    public function show(Request $request, InventoryRequest $inventoryRequest): Response
    {
        abort_unless($this->mayView($request, $inventoryRequest), 403);

        $inventoryRequest->load([
            'employee:id,name,emp_number',
            'approvedBy:id,name',
            'inventoryRequestItems.item:id,name,code,unit',
            'inventoryRequestApprovals' => fn ($query) => $query->latest('action_date'),
            'inventoryRequestApprovals.approver:id,name,emp_number',
            'inventoryIssues' => fn ($query) => $query->latest('issue_date'),
            'inventoryIssues.issuedBy:id,name',
            'inventoryIssues.warehouse:id,name',
        ]);

        return Inertia::render('inventory/requests/show', [
            'inventoryRequest' => $inventoryRequest,
            'mayChange' => $this->mayChange($request, $inventoryRequest),
            ...$this->formOptions($request, $this->mayFileForOthers($request->user())),
        ]);
    }

    public function update(Request $request, InventoryRequest $inventoryRequest): RedirectResponse
    {
        abort_unless($this->mayChange($request, $inventoryRequest), 403);

        if ($inventoryRequest->status !== 'pending') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only pending requests can be changed.')]);

            return back();
        }

        $validated = $this->validateRequest($request);
        $employeeId = $this->mayFileForOthers($request->user()) && ! empty($validated['employee_id'])
            ? $validated['employee_id']
            : $inventoryRequest->employee_id;

        DB::transaction(function () use ($validated, $employeeId, $inventoryRequest) {
            $inventoryRequest->update(['employee_id' => $employeeId]);

            $inventoryRequest->inventoryRequestItems()->delete();
            $inventoryRequest->inventoryRequestItems()->createMany($this->itemLines($validated['items'], withSpecification: true));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Inventory request updated successfully.')]);

        return back();
    }

    public function destroy(Request $request, InventoryRequest $inventoryRequest): RedirectResponse
    {
        abort_unless($this->mayChange($request, $inventoryRequest), 403);

        if ($inventoryRequest->status !== 'pending') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only pending requests can be deleted.')]);

            return back();
        }

        DB::transaction(function () use ($inventoryRequest) {
            $inventoryRequest->inventoryRequestApprovals()->delete();
            $inventoryRequest->inventoryRequestItems()->delete();
            $inventoryRequest->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Inventory request deleted successfully.')]);

        return to_route('inventory-requests.index');
    }

    public function approve(Request $request, InventoryRequest $inventoryRequest): RedirectResponse
    {
        return $this->decide($request, $inventoryRequest, 'approved');
    }

    public function reject(Request $request, InventoryRequest $inventoryRequest): RedirectResponse
    {
        return $this->decide($request, $inventoryRequest, 'rejected');
    }

    /**
     * Record an approval or rejection of a pending request by the signed-in employee.
     */
    private function decide(Request $request, InventoryRequest $inventoryRequest, string $decision): RedirectResponse
    {
        $validated = $request->validate([
            'notes' => [$decision === 'rejected' ? 'required' : 'nullable', 'string', 'max:2000'],
        ]);

        if ($inventoryRequest->status !== 'pending') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only pending requests can be approved or rejected.')]);

            return back();
        }

        $approverId = $this->actingEmployeeId($request);

        if ($approverId === null) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Your account is not linked to an employee record, so it cannot approve or reject.')]);

            return back();
        }

        DB::transaction(function () use ($inventoryRequest, $decision, $approverId, $validated) {
            $inventoryRequest->update([
                'status' => $decision,
                'approved_by' => $decision === 'approved' ? $approverId : null,
                'approved_by_id' => $decision === 'approved' ? $approverId : null,
                'approved_at' => $decision === 'approved' ? now() : null,
            ]);

            $inventoryRequest->inventoryRequestApprovals()->create([
                'approver_id' => $approverId,
                'approver_id_id' => $approverId,
                'status' => $decision,
                'notes' => $validated['notes'] ?? null,
                'action_date' => now(),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => $decision === 'approved'
            ? __('Request approved.')
            : __('Request rejected.')]);

        return back();
    }

    /**
     * Approvers and store staff work with everyone's requests; requesters only with their own.
     */
    private function seesAllRequests(?User $user): bool
    {
        return (bool) $user?->can('inventory.approval') || (bool) $user?->can('inventory.issue');
    }

    /**
     * Only approvers may file a request on someone else's behalf.
     */
    private function mayFileForOthers(?User $user): bool
    {
        return (bool) $user?->can('inventory.approval');
    }

    private function mayView(Request $request, InventoryRequest $inventoryRequest): bool
    {
        return $this->seesAllRequests($request->user())
            || $inventoryRequest->employee_id === $this->actingEmployeeId($request);
    }

    /**
     * The requester and approvers may change or withdraw a request.
     */
    private function mayChange(Request $request, InventoryRequest $inventoryRequest): bool
    {
        return $this->mayFileForOthers($request->user())
            || $inventoryRequest->employee_id === $this->actingEmployeeId($request);
    }

    /**
     * @return array{employee_id?: string|null, items: list<array{item_id: string, quantity: int, specification?: string|null}>}
     */
    private function validateRequest(Request $request): array
    {
        return $request->validate([
            'employee_id' => ['nullable', 'string', Rule::exists(Employee::class, 'id')],
            ...$this->itemRules(withSpecification: true),
        ], $this->itemMessages());
    }
}

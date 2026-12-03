<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\OvertimeApprovalLog;
use App\Models\OvertimeRequest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Overtime requests on which the signed-in employee is an approver: the
 * requester's supervisor (level 1) or the supervisor above with overtime
 * approval authority (level 2). See AssignOvertimeApprovers.
 */
class OvertimeApprovalController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:personal.view|personal.manage|overtime.approval');
    }

    /** What the list can be narrowed to; "pending" is what waits on the signed-in approver. */
    private const STATUSES = ['pending', 'approved', 'rejected', 'completed', 'all'];

    /**
     * Overtime requests the signed-in employee is an approver on, newest
     * first. By default only those waiting on their decision; they can also be
     * filtered by the request's status and searched by number, title or
     * requester.
     */
    public function index(Request $request): Response
    {
        $employee = $this->currentEmployee();

        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : 'pending';

        $overtimeRequests = $this->assignedTo($employee)
            ->with(['requester:id,name,emp_number'])
            ->withCount('members')
            ->when($status === 'pending', fn (Builder $query) => $this->awaiting($query, $employee))
            ->when(! in_array($status, ['pending', 'all'], true), fn (Builder $query) => $query->where('status', $status))
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('request_number', 'like', "%{$search}%")
                ->orWhere('title', 'like', "%{$search}%")
                ->orWhereHas('requester', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $awaitingIds = $this->awaiting(OvertimeRequest::query(), $employee)
            ->whereKey($overtimeRequests->getCollection()->modelKeys())
            ->pluck('id')
            ->all();

        $overtimeRequests->getCollection()->each(
            fn (OvertimeRequest $overtimeRequest) => $overtimeRequest->setAttribute('can_decide', in_array($overtimeRequest->id, $awaitingIds, true)),
        );

        $counts = $this->assignedTo($employee)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('overtime-approvals/index', [
            'overtimeRequests' => $overtimeRequests,
            'summary' => [
                'pending' => $this->awaiting(OvertimeRequest::query(), $employee)->count(),
                'approved' => (int) $counts->get('approved', 0),
                'rejected' => (int) $counts->get('rejected', 0),
                'completed' => (int) $counts->get('completed', 0),
            ],
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'per_page' => $perPage],
        ]);
    }

    public function show(OvertimeRequest $overtimeRequest): Response
    {
        $employee = $this->currentEmployee();

        if (! $overtimeRequest->approvalLogs()->where('approver_id', $employee->id)->exists()) {
            abort(403, __('You are not authorized to view this overtime request.'));
        }

        $overtimeRequest->load(['requester', 'approver', 'members.employee', 'approvalLogs.approver']);

        return Inertia::render('overtime-approvals/show', [
            'overtimeRequest' => $overtimeRequest,
            'canDecide' => $this->currentApproval($overtimeRequest)?->approver_id === $employee->id,
        ]);
    }

    /** Approve the request at the approver's level; the last level approves the request. */
    public function approve(Request $request, OvertimeRequest $overtimeRequest): RedirectResponse
    {
        return $this->decide($request, $overtimeRequest, OvertimeApprovalLog::STATUS_APPROVED);
    }

    /** Reject the request at the approver's level, which ends it. */
    public function reject(Request $request, OvertimeRequest $overtimeRequest): RedirectResponse
    {
        return $this->decide($request, $overtimeRequest, OvertimeApprovalLog::STATUS_REJECTED);
    }

    /**
     * Record the approver's decision on their level. Approving hands the
     * request to the next level, or approves it at the last one; rejecting
     * ends it and needs a reason.
     */
    private function decide(Request $request, OvertimeRequest $overtimeRequest, string $decision): RedirectResponse
    {
        $employee = $this->currentEmployee();

        $validated = $request->validate([
            'notes' => [$decision === OvertimeApprovalLog::STATUS_REJECTED ? 'required' : 'nullable', 'string', 'max:2000'],
        ]);

        if ($overtimeRequest->status !== 'pending') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This request is not pending approval.')]);

            return back();
        }

        $currentApproval = $this->currentApproval($overtimeRequest);

        if ($currentApproval?->approver_id !== $employee->id) {
            abort(403, __('You are not authorized to decide on this request at this stage.'));
        }

        DB::transaction(function () use ($overtimeRequest, $currentApproval, $employee, $validated, $decision): void {
            $currentApproval->update([
                'status' => $decision,
                'notes' => $validated['notes'] ?? null,
                'action_date' => now(),
            ]);

            if ($decision === OvertimeApprovalLog::STATUS_REJECTED) {
                $overtimeRequest->update(['status' => 'rejected']);

                return;
            }

            $isLastLevel = ! $overtimeRequest->approvalLogs()
                ->where('status', OvertimeApprovalLog::STATUS_PENDING)
                ->exists();

            if ($isLastLevel) {
                $overtimeRequest->update([
                    'status' => 'approved',
                    'approved_by' => $employee->id,
                    'approved_at' => now(),
                ]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => $decision === OvertimeApprovalLog::STATUS_REJECTED
            ? __('Overtime request rejected.')
            : __('Overtime request approved successfully.')]);

        return back();
    }

    /** The lowest level still waiting for a decision, i.e. whose turn it is. */
    private function currentApproval(OvertimeRequest $overtimeRequest): ?OvertimeApprovalLog
    {
        return $overtimeRequest->approvalLogs()
            ->where('status', OvertimeApprovalLog::STATUS_PENDING)
            ->orderBy('level')
            ->first();
    }

    /**
     * Overtime requests the employee is an approver on, at any level.
     *
     * @return Builder<OvertimeRequest>
     */
    private function assignedTo(Employee $employee): Builder
    {
        return OvertimeRequest::query()
            ->whereHas('approvalLogs', fn (Builder $query) => $query->where('approver_id', $employee->id));
    }

    /**
     * Narrow a query to pending requests whose lowest pending approval level
     * belongs to the employee, i.e. it is their turn.
     *
     * @param  Builder<OvertimeRequest>  $query
     * @return Builder<OvertimeRequest>
     */
    private function awaiting(Builder $query, Employee $employee): Builder
    {
        return $query
            ->where('status', 'pending')
            ->whereHas('approvalLogs', fn (Builder $query) => $query
                ->where('approver_id', $employee->id)
                ->where('status', OvertimeApprovalLog::STATUS_PENDING)
                ->whereNotExists(fn ($earlier) => $earlier
                    ->selectRaw('1')
                    ->from('overtime_approval_logs as earlier')
                    ->whereColumn('earlier.overtime_request_id', 'overtime_approval_logs.overtime_request_id')
                    ->where('earlier.status', OvertimeApprovalLog::STATUS_PENDING)
                    ->whereColumn('earlier.level', '<', 'overtime_approval_logs.level')));
    }

    /** The signed-in user's employee profile; approvals are always acted on as that employee. */
    private function currentEmployee(): Employee
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        return $employee;
    }
}

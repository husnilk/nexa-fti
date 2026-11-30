<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\LeaveApproval;
use App\Models\LeaveRequest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class LeaveApprovalController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:leave.approval');
    }

    /** Which requests the list shows: those waiting on the approver, or every one they are in. */
    private const SCOPES = ['awaiting', 'all'];

    /**
     * Leave requests the signed-in employee is an approver on, newest first.
     * "awaiting" (the default) keeps only those whose next pending level is
     * theirs; they can also be searched by employee or leave type.
     */
    public function index(Request $request): Response
    {
        $employee = $this->currentEmployee();

        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $scope = in_array($request->query('scope'), self::SCOPES, true) ? $request->query('scope') : 'awaiting';

        $leaveRequests = LeaveRequest::query()
            ->whereHas('leaveApprovals', fn (Builder $query) => $query->where('approver_id', $employee->id))
            ->when($scope === 'awaiting', fn (Builder $query) => $this->awaiting($query, $employee))
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->whereHas('employee', fn (Builder $query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('emp_number', 'like', "%{$search}%"))
                ->orWhereHas('leaveType', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->with(['employee:id,name,emp_number', 'leaveType:id,name', 'leaveApprovals.approver:id,name'])
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $decisions = LeaveApproval::query()
            ->where('approver_id', $employee->id)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('leave-approvals/index', [
            'leaveRequests' => $leaveRequests,
            'summary' => [
                'awaiting' => $this->awaiting(LeaveRequest::query(), $employee)->count(),
                'approved' => (int) $decisions->get('approved', 0),
                'rejected' => (int) $decisions->get('rejected', 0),
                'assigned' => LeaveRequest::query()
                    ->whereHas('leaveApprovals', fn (Builder $query) => $query->where('approver_id', $employee->id))
                    ->count(),
            ],
            'currentEmployeeId' => $employee->id,
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'scope' => $scope, 'per_page' => $perPage],
        ]);
    }

    public function show(Request $request, LeaveRequest $leaveRequest): Response
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        $isApprover = $leaveRequest->leaveApprovals()
            ->where('approver_id', $employee->id)
            ->exists();

        if (! $isApprover) {
            abort(403, __('You are not authorized to view this leave request.'));
        }

        $leaveRequest->load(['employee', 'leaveType', 'leaveApprovals.approver']);

        return Inertia::render('leave-approvals/show', [
            'leaveRequest' => $leaveRequest,
            'currentEmployeeId' => $employee->id,
        ]);
    }

    public function approve(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        $validated = $request->validate([
            'notes' => 'nullable|string',
        ]);

        $currentApproval = $leaveRequest->leaveApprovals()
            ->where('status', 'pending')
            ->orderBy('level')
            ->first();

        if (! $currentApproval || $currentApproval->approver_id !== $employee->id) {
            abort(403, __('You are not authorized to approve this request at this stage.'));
        }

        DB::transaction(function () use ($leaveRequest, $currentApproval, $validated) {
            $currentApproval->update([
                'status' => 'approved',
                'notes' => $validated['notes'] ?? null,
                'action_date' => now(),
            ]);

            $nextApproval = $leaveRequest->leaveApprovals()
                ->where('status', 'pending')
                ->where('level', '>', $currentApproval->level)
                ->first();

            if (! $nextApproval) {
                $leaveRequest->update([
                    'status' => 'approved',
                    'approved_at' => now(),
                ]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave request approved successfully.')]);

        return back();
    }

    public function reject(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        $validated = $request->validate([
            'notes' => 'required|string',
        ]);

        $currentApproval = $leaveRequest->leaveApprovals()
            ->where('status', 'pending')
            ->orderBy('level')
            ->first();

        if (! $currentApproval || $currentApproval->approver_id !== $employee->id) {
            abort(403, __('You are not authorized to reject this request at this stage.'));
        }

        DB::transaction(function () use ($leaveRequest, $currentApproval, $validated) {
            $currentApproval->update([
                'status' => 'rejected',
                'notes' => $validated['notes'],
                'action_date' => now(),
            ]);

            $leaveRequest->update([
                'status' => 'rejected',
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave request rejected.')]);

        return back();
    }

    /**
     * Narrow a leave request query to pending requests whose lowest pending
     * approval level belongs to the given employee, i.e. it is their turn.
     *
     * @param  Builder<LeaveRequest>  $query
     * @return Builder<LeaveRequest>
     */
    private function awaiting(Builder $query, Employee $employee): Builder
    {
        return $query
            ->where('status', 'pending')
            ->whereHas('leaveApprovals', fn (Builder $query) => $query
                ->where('approver_id', $employee->id)
                ->where('status', 'pending')
                ->whereNotExists(fn ($earlier) => $earlier
                    ->selectRaw('1')
                    ->from('leave_approvals as earlier')
                    ->whereColumn('earlier.leave_request_id', 'leave_approvals.leave_request_id')
                    ->where('earlier.status', 'pending')
                    ->whereColumn('earlier.level', '<', 'leave_approvals.level')));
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

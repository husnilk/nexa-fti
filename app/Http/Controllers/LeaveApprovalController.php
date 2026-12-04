<?php

namespace App\Http\Controllers;

use App\Actions\CountLeaveDays;
use App\Actions\RecordLeaveAttendance;
use App\Models\Employee;
use App\Models\LeaveApproval;
use App\Models\LeaveRequest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class LeaveApprovalController extends Controller
{
    public function __construct(
        private CountLeaveDays $countLeaveDays,
        private RecordLeaveAttendance $recordAttendance,
    ) {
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
                'approved' => (int) $decisions->get('approved', 0) + (int) $decisions->get('modified', 0),
                'rejected' => (int) $decisions->get('rejected', 0),
                'postponed' => (int) $decisions->get('postponed', 0),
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

    /** Approve the request at the approver's level; the last level approves the request. */
    public function approve(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        return $this->decide($request, $leaveRequest, LeaveApproval::STATUS_APPROVED);
    }

    /** Approve the request with other dates (perubahan); the request keeps its original dates. */
    public function modify(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        return $this->decide($request, $leaveRequest, LeaveApproval::STATUS_MODIFIED);
    }

    /** Postpone the leave (ditangguhkan), which ends the request. */
    public function postpone(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        return $this->decide($request, $leaveRequest, LeaveApproval::STATUS_POSTPONED);
    }

    /** Reject the request, which ends it. */
    public function reject(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        return $this->decide($request, $leaveRequest, LeaveApproval::STATUS_REJECTED);
    }

    /**
     * Record the approver's decision on their level. Approving or modifying
     * hands the request to the next level, or approves it at the last level
     * and marks the leave in the attendance. Rejecting or postponing ends the
     * request. Every decision but a plain approval needs a reason.
     */
    private function decide(Request $request, LeaveRequest $leaveRequest, string $decision): RedirectResponse
    {
        $employee = $this->currentEmployee();
        $isModified = $decision === LeaveApproval::STATUS_MODIFIED;

        $validated = $request->validate([
            'notes' => [$decision === LeaveApproval::STATUS_APPROVED ? 'nullable' : 'required', 'string', 'max:2000'],
            'start_date' => [Rule::requiredIf($isModified), 'nullable', 'date'],
            'end_date' => [Rule::requiredIf($isModified), 'nullable', 'date', 'after_or_equal:start_date'],
        ]);

        if ($leaveRequest->status !== LeaveRequest::STATUS_PENDING) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This leave request is no longer awaiting approval.')]);

            return back();
        }

        $currentApproval = $leaveRequest->leaveApprovals()
            ->where('status', LeaveApproval::STATUS_PENDING)
            ->orderBy('level')
            ->first();

        if (! $currentApproval || $currentApproval->approver_id !== $employee->id) {
            abort(403, __('You are not authorized to decide on this request at this stage.'));
        }

        $totalDays = null;

        if ($isModified) {
            $totalDays = $this->countLeaveDays->handle($leaveRequest->leaveType, $validated['start_date'], $validated['end_date']);

            if ($totalDays < 1) {
                throw ValidationException::withMessages([
                    'end_date' => __('These dates take no working day: they fall on weekends, holidays or cuti bersama.'),
                ]);
            }
        }

        DB::transaction(function () use ($leaveRequest, $currentApproval, $validated, $decision, $isModified, $totalDays): void {
            $currentApproval->update([
                'status' => $decision,
                'notes' => $validated['notes'] ?? null,
                'action_date' => now(),
            ]);

            if ($isModified) {
                $leaveRequest->update([
                    'original_start_date' => $leaveRequest->original_start_date ?? $leaveRequest->start_date,
                    'original_end_date' => $leaveRequest->original_end_date ?? $leaveRequest->end_date,
                    'start_date' => $validated['start_date'],
                    'end_date' => $validated['end_date'],
                    'total_days' => $totalDays,
                ]);
            }

            if (in_array($decision, [LeaveApproval::STATUS_REJECTED, LeaveApproval::STATUS_POSTPONED], true)) {
                $leaveRequest->update(['status' => $decision]);

                return;
            }

            $isLastLevel = ! $leaveRequest->leaveApprovals()
                ->where('status', LeaveApproval::STATUS_PENDING)
                ->where('level', '>', $currentApproval->level)
                ->exists();

            if ($isLastLevel) {
                $leaveRequest->update([
                    'status' => LeaveRequest::STATUS_APPROVED,
                    'approved_at' => now(),
                ]);

                $this->recordAttendance->handle($leaveRequest->refresh());
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => match ($decision) {
            LeaveApproval::STATUS_APPROVED => __('Leave request approved successfully.'),
            LeaveApproval::STATUS_MODIFIED => __('Leave request approved with changed dates.'),
            LeaveApproval::STATUS_POSTPONED => __('Leave request postponed.'),
            default => __('Leave request rejected.'),
        }]);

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

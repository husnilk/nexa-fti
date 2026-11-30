<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class LeaveRequestController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:leave.view')->only(['index', 'show']);
        $this->middleware('permission:leave.manage')->only(['store', 'approve', 'reject', 'destroy']);
    }

    /** The statuses a leave request can have, in the order the filter lists them. */
    private const STATUSES = ['pending', 'approved', 'rejected', 'cancelled'];

    /**
     * Leave requests, newest first, searchable by employee or leave type and
     * filterable by status, with the options the new-request form needs.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';
        $today = today();

        $leaveRequests = LeaveRequest::query()
            ->with(['employee:id,name,emp_number', 'leaveType:id,name'])
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->whereHas('employee', fn (Builder $query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('emp_number', 'like', "%{$search}%"))
                ->orWhereHas('leaveType', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $counts = LeaveRequest::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('leave-requests/index', [
            'leaveRequests' => $leaveRequests,
            'summary' => [
                'pending' => (int) $counts->get('pending', 0),
                'approved' => (int) $counts->get('approved', 0),
                'rejected' => (int) $counts->get('rejected', 0),
                'on_leave_today' => LeaveRequest::query()
                    ->where('status', 'approved')
                    ->whereDate('start_date', '<=', $today)
                    ->whereDate('end_date', '>=', $today)
                    ->distinct()
                    ->count('employee_id'),
            ],
            'leaveTypes' => LeaveType::query()->orderBy('name')->get(['id', 'name']),
            'employees' => Employee::query()
                ->where('status', Employee::STATUS_ACTIVE)
                ->orderBy('name')
                ->get(['id', 'name', 'emp_number']),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'per_page' => $perPage],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'leave_type_id' => 'required|exists:leave_types,id',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'total_days' => 'required|integer|min:1',
            'reason' => 'required|string',
            'address_leave' => 'nullable|string',
            'contact_leave' => 'nullable|string',
            'approver_level_1_id' => 'required|exists:employees,id',
            'approver_level_2_id' => 'required|exists:employees,id',
        ]);

        DB::transaction(function () use ($validated) {
            $leaveRequest = LeaveRequest::create([
                'employee_id' => $validated['employee_id'],
                'leave_type_id' => $validated['leave_type_id'],
                'start_date' => $validated['start_date'],
                'end_date' => $validated['end_date'],
                'total_days' => $validated['total_days'],
                'reason' => $validated['reason'],
                'address_leave' => $validated['address_leave'] ?? null,
                'contact_leave' => $validated['contact_leave'] ?? null,
                'status' => 'pending',
                'submitted_at' => now(),
            ]);

            // Level 1 Approval
            $leaveRequest->leaveApprovals()->create([
                'approver_id' => $validated['approver_level_1_id'],
                'level' => 1,
                'status' => 'pending',
            ]);

            // Level 2 Approval
            $leaveRequest->leaveApprovals()->create([
                'approver_id' => $validated['approver_level_2_id'],
                'level' => 2,
                'status' => 'pending',
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave request submitted successfully.')]);

        return back();
    }

    public function show(LeaveRequest $leaveRequest): Response
    {
        $leaveRequest->load(['employee', 'leaveType', 'leaveApprovals.approver']);

        return Inertia::render('leave-requests/show', [
            'leaveRequest' => $leaveRequest,
        ]);
    }

    public function approve(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        $validated = $request->validate([
            'notes' => 'nullable|string',
        ]);

        // In a real app, we'd check if the current user is the actual approver for the current level
        // For now, we'll assume the managing user is acting on behalf of the approver or is an admin

        $currentApproval = $leaveRequest->leaveApprovals()
            ->where('status', 'pending')
            ->orderBy('level')
            ->first();

        if (! $currentApproval) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('No pending approval found.')]);

            return back();
        }

        DB::transaction(function () use ($leaveRequest, $currentApproval, $validated) {
            $currentApproval->update([
                'status' => 'approved',
                'notes' => $validated['notes'] ?? null,
                'action_date' => now(),
            ]);

            // If it's the last level, mark the request as approved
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

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave request approved for level :level', ['level' => $currentApproval->level])]);

        return back();
    }

    public function reject(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        $validated = $request->validate([
            'notes' => 'required|string',
        ]);

        $currentApproval = $leaveRequest->leaveApprovals()
            ->where('status', 'pending')
            ->orderBy('level')
            ->first();

        if (! $currentApproval) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('No pending approval found.')]);

            return back();
        }

        DB::transaction(function () use ($leaveRequest, $currentApproval, $validated) {
            $currentApproval->update([
                'status' => 'rejected',
                'notes' => $validated['notes'] ?? null,
                'action_date' => now(),
            ]);

            $leaveRequest->update([
                'status' => 'rejected',
            ]);

            // Any remaining levels are also marked as rejected (implicit) or stayed pending
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave request rejected.')]);

        return back();
    }

    public function destroy(LeaveRequest $leaveRequest): RedirectResponse
    {
        $leaveRequest->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave request deleted.')]);

        return redirect()->route('leave-requests.index');
    }
}

<?php

namespace App\Http\Controllers\Hr;

use App\Actions\MakeLeaveRequestForm;
use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class LeaveRequestController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:leave.view')->only(['index', 'show', 'pdf']);
        $this->middleware('permission:leave.manage')->only(['store', 'destroy']);
    }

    /** The statuses a leave request can have, in the order the filter lists them. */
    private const STATUSES = ['pending', 'approved', 'rejected', 'postponed', 'cancelled'];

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

        // Drafts are private to the employee until they are submitted.
        $leaveRequests = LeaveRequest::query()
            ->where('status', '!=', LeaveRequest::STATUS_DRAFT)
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
        abort_if($leaveRequest->status === LeaveRequest::STATUS_DRAFT, 404);

        $leaveRequest->load(['employee', 'leaveType', 'leaveApprovals.approver']);

        return Inertia::render('leave-requests/show', [
            'leaveRequest' => $leaveRequest,
        ]);
    }

    /** Download the leave request as the official leave form. */
    public function pdf(LeaveRequest $leaveRequest, MakeLeaveRequestForm $form): HttpResponse
    {
        abort_if($leaveRequest->status === LeaveRequest::STATUS_DRAFT, 404);

        return $form->download($leaveRequest);
    }

    /** Delete a request no approver has decided on; a processed request is kept as a record. */
    public function destroy(LeaveRequest $leaveRequest): RedirectResponse
    {
        if ($leaveRequest->isProcessed()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('A processed leave request cannot be deleted.')]);

            return back();
        }

        $leaveRequest->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave request deleted.')]);

        return redirect()->route('leave-requests.index');
    }
}

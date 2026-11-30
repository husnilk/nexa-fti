<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class PersonalLeaveRequestController extends Controller
{
    /** The statuses a leave request can have, in the order the filter lists them. */
    private const STATUSES = ['pending', 'approved', 'rejected', 'cancelled'];

    public function __construct()
    {
        $this->middleware('permission:personal.manage');
    }

    /**
     * The signed-in employee's own leave requests, newest first, searchable by
     * leave type or reason and filterable by status, with the options the
     * new-request form needs.
     */
    public function index(Request $request): Response
    {
        $employee = $this->currentEmployee();

        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';

        $leaveRequests = LeaveRequest::query()
            ->with(['leaveType:id,name', 'leaveApprovals.approver:id,name'])
            ->where('employee_id', $employee->id)
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('reason', 'like', "%{$search}%")
                ->orWhereHas('leaveType', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $counts = LeaveRequest::query()
            ->where('employee_id', $employee->id)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('personal-leave-requests/index', [
            'leaveRequests' => $leaveRequests,
            'summary' => [
                'pending' => (int) $counts->get('pending', 0),
                'approved' => (int) $counts->get('approved', 0),
                'rejected' => (int) $counts->get('rejected', 0),
                'days_taken_this_year' => (int) LeaveRequest::query()
                    ->where('employee_id', $employee->id)
                    ->where('status', 'approved')
                    ->whereYear('start_date', today()->year)
                    ->sum('total_days'),
            ],
            'leaveTypes' => LeaveType::query()->orderBy('name')->get(['id', 'name']),
            'approvers' => Employee::query()
                ->where('status', Employee::STATUS_ACTIVE)
                ->whereKeyNot($employee->id)
                ->orderBy('name')
                ->get(['id', 'name', 'emp_number']),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'per_page' => $perPage],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $employee = $this->currentEmployee();

        $validated = $request->validate([
            'leave_type_id' => 'required|exists:leave_types,id',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'total_days' => 'required|integer|min:1',
            'reason' => 'required|string',
            'address_leave' => 'nullable|string',
            'contact_leave' => 'nullable|string',
            'approver_level_1_id' => 'required|exists:employees,id|not_in:'.$employee->id,
            'approver_level_2_id' => 'required|exists:employees,id|not_in:'.$employee->id,
        ]);

        DB::transaction(function () use ($validated, $employee) {
            $leaveRequest = LeaveRequest::create([
                'employee_id' => $employee->id,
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

            $leaveRequest->leaveApprovals()->create([
                'approver_id' => $validated['approver_level_1_id'],
                'level' => 1,
                'status' => 'pending',
            ]);

            $leaveRequest->leaveApprovals()->create([
                'approver_id' => $validated['approver_level_2_id'],
                'level' => 2,
                'status' => 'pending',
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave request submitted successfully.')]);

        return back();
    }

    public function show(LeaveRequest $personalLeaveRequest): Response
    {
        $employee = auth()->user()->employee;

        if (! $employee || $personalLeaveRequest->employee_id !== $employee->id) {
            abort(403, __('You are not authorized to view this leave request.'));
        }

        $personalLeaveRequest->load(['employee', 'leaveType', 'leaveApprovals.approver']);

        return Inertia::render('personal-leave-requests/show', [
            'leaveRequest' => $personalLeaveRequest,
        ]);
    }

    /** The signed-in user's employee profile; requests are always made as that employee. */
    private function currentEmployee(): Employee
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        return $employee;
    }
}

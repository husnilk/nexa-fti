<?php

namespace App\Http\Controllers;

use App\Models\OvertimeRequest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class OvertimeApprovalController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:overtime.approval');
    }

    /** What the list can be narrowed to; "pending" is what still needs a decision. */
    private const STATUSES = ['pending', 'approved', 'rejected', 'completed', 'all'];

    /**
     * Overtime requests to decide on, newest first. Those still pending are
     * shown by default; they can also be searched by number, title or requester.
     */
    public function index(Request $request): Response
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : 'pending';

        $overtimeRequests = OvertimeRequest::query()
            ->with(['requester:id,name,emp_number'])
            ->withCount('members')
            ->when($status !== 'all', fn (Builder $query) => $query->where('status', $status))
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('request_number', 'like', "%{$search}%")
                ->orWhere('title', 'like', "%{$search}%")
                ->orWhereHas('requester', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $counts = OvertimeRequest::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('overtime-approvals/index', [
            'overtimeRequests' => $overtimeRequests,
            'summary' => [
                'pending' => (int) $counts->get('pending', 0),
                'approved' => (int) $counts->get('approved', 0),
                'rejected' => (int) $counts->get('rejected', 0),
                'completed' => (int) $counts->get('completed', 0),
            ],
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'per_page' => $perPage],
        ]);
    }

    public function show(Request $request, OvertimeRequest $overtimeRequest): Response
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        $overtimeRequest->load(['requester', 'approver', 'members.employee', 'approvalLogs.approver']);

        return Inertia::render('overtime-approvals/show', [
            'overtimeRequest' => $overtimeRequest,
        ]);
    }

    public function approve(Request $request, OvertimeRequest $overtimeRequest): RedirectResponse
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        if ($overtimeRequest->status !== 'pending') {
            abort(400, __('This request is not pending approval.'));
        }

        $validated = $request->validate([
            'notes' => 'nullable|string',
        ]);

        DB::transaction(function () use ($overtimeRequest, $employee, $validated) {
            $overtimeRequest->approvalLogs()->create([
                'approver_id' => $employee->id,
                'status' => 'approved',
                'notes' => $validated['notes'] ?? null,
                'action_date' => now(),
            ]);

            $overtimeRequest->update([
                'status' => 'approved',
                'approved_by' => $employee->id,
                'approved_at' => now(),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request approved successfully.')]);

        return redirect()->route('overtime-approvals.index');
    }

    public function reject(Request $request, OvertimeRequest $overtimeRequest): RedirectResponse
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        if ($overtimeRequest->status !== 'pending') {
            abort(400, __('This request is not pending approval.'));
        }

        $validated = $request->validate([
            'notes' => 'required|string',
        ]);

        DB::transaction(function () use ($overtimeRequest, $employee, $validated) {
            $overtimeRequest->approvalLogs()->create([
                'approver_id' => $employee->id,
                'status' => 'rejected',
                'notes' => $validated['notes'],
                'action_date' => now(),
            ]);

            $overtimeRequest->update([
                'status' => 'rejected',
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request rejected.')]);

        return redirect()->route('overtime-approvals.index');
    }
}

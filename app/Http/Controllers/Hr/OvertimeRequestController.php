<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\OvertimeRequest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class OvertimeRequestController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:overtime.view')->only(['index', 'show']);
        $this->middleware('permission:overtime.manage')->only(['store', 'approve', 'reject', 'destroy']);
    }

    /** The statuses an overtime request can have, in the order the filter lists them. */
    private const STATUSES = ['draft', 'pending', 'approved', 'rejected', 'completed', 'cancelled'];

    /**
     * Overtime requests, newest first, searchable by number, title or requester
     * and filterable by status, with the options the new-request form needs.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';

        $overtimeRequests = OvertimeRequest::query()
            ->with(['requester:id,name,emp_number'])
            ->withCount('members')
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('request_number', 'like', "%{$search}%")
                ->orWhere('title', 'like', "%{$search}%")
                ->orWhereHas('requester', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $counts = OvertimeRequest::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('overtime-requests/index', [
            'overtimeRequests' => $overtimeRequests,
            'summary' => [
                'pending' => (int) $counts->get('pending', 0),
                'approved' => (int) $counts->get('approved', 0),
                'completed' => (int) $counts->get('completed', 0),
                'rejected' => (int) $counts->get('rejected', 0),
            ],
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
            'request_number' => 'required|string|unique:overtime_requests,request_number',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'request_date' => 'required|date',
            'planned_start_time' => 'required|date',
            'planned_end_time' => 'required|date|after:planned_start_time',
            'submitted_by' => 'required|exists:employees,id',
            'members' => 'required|array|min:1',
            'members.*.employee_id' => 'required|exists:employees,id',
            'members.*.role' => 'nullable|string|max:255',
            'members.*.job_desc' => 'nullable|string',
            'members.*.planned_hours' => 'required|numeric|min:0.5',
        ]);

        DB::transaction(function () use ($validated) {
            $overtimeRequest = OvertimeRequest::create([
                'request_number' => $validated['request_number'],
                'title' => $validated['title'],
                'description' => $validated['description'],
                'request_date' => $validated['request_date'],
                'planned_start_time' => $validated['planned_start_time'],
                'planned_end_time' => $validated['planned_end_time'],
                'submitted_by' => $validated['submitted_by'],
                'status' => 'pending',
                'submitted_at' => now(),
            ]);

            foreach ($validated['members'] as $memberData) {
                $overtimeRequest->members()->create($memberData);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request submitted successfully.')]);

        return back();
    }

    public function show(OvertimeRequest $overtimeRequest): Response
    {
        $overtimeRequest->load(['requester', 'approver', 'members.employee', 'approvalLogs.approver']);

        return Inertia::render('overtime-requests/show', [
            'overtimeRequest' => $overtimeRequest,
        ]);
    }

    public function approve(Request $request, OvertimeRequest $overtimeRequest): RedirectResponse
    {
        $validated = $request->validate([
            'notes' => 'nullable|string',
        ]);

        $approver = $this->actingApprover($request, $overtimeRequest);

        if ($approver instanceof RedirectResponse) {
            return $approver;
        }

        DB::transaction(function () use ($overtimeRequest, $approver, $validated) {
            $overtimeRequest->approvalLogs()->create([
                'approver_id' => $approver->id,
                'status' => 'approved',
                'notes' => $validated['notes'] ?? null,
                'action_date' => now(),
            ]);

            $overtimeRequest->update([
                'status' => 'approved',
                'approved_by' => $approver->id,
                'approved_at' => now(),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request approved.')]);

        return back();
    }

    public function reject(Request $request, OvertimeRequest $overtimeRequest): RedirectResponse
    {
        $validated = $request->validate([
            'notes' => 'required|string',
        ]);

        $approver = $this->actingApprover($request, $overtimeRequest);

        if ($approver instanceof RedirectResponse) {
            return $approver;
        }

        DB::transaction(function () use ($overtimeRequest, $approver, $validated) {
            $overtimeRequest->approvalLogs()->create([
                'approver_id' => $approver->id,
                'status' => 'rejected',
                'notes' => $validated['notes'] ?? null,
                'action_date' => now(),
            ]);

            $overtimeRequest->update([
                'status' => 'rejected',
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request rejected.')]);

        return back();
    }

    public function destroy(OvertimeRequest $overtimeRequest): RedirectResponse
    {
        $overtimeRequest->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request deleted.')]);

        return redirect()->route('overtime-requests.index');
    }

    /**
     * The signed-in user's employee profile, who approves or rejects the request,
     * or a redirect back with an error when they have none or the request is not
     * pending.
     */
    private function actingApprover(Request $request, OvertimeRequest $overtimeRequest): Employee|RedirectResponse
    {
        $approver = $request->user()->employee;

        $error = match (true) {
            $approver === null => __('You do not have an employee profile associated with your user account.'),
            $overtimeRequest->status !== 'pending' => __('This request is not pending approval.'),
            default => null,
        };

        if ($error !== null) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $error]);

            return back();
        }

        return $approver;
    }
}

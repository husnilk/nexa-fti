<?php

namespace App\Http\Controllers\Hr;

use App\Actions\AssignOvertimeApprovers;
use App\Actions\CheckOvertimeSchedule;
use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\OvertimeRequest;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class OvertimeRequestController extends Controller
{
    public function __construct(
        private AssignOvertimeApprovers $assignApprovers,
        private CheckOvertimeSchedule $schedule,
    ) {
        $this->middleware('permission:overtime.view')->only(['index', 'show']);
        $this->middleware('permission:overtime.manage')->only(['store', 'destroy']);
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

        $this->schedule->handle(
            CarbonImmutable::parse($validated['planned_start_time']),
            CarbonImmutable::parse($validated['planned_end_time']),
            $validated['members'],
        );

        DB::transaction(function () use ($validated) {
            $overtimeRequest = OvertimeRequest::create([
                'request_number' => $validated['request_number'],
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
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

            $this->assignApprovers->handle($overtimeRequest, Employee::findOrFail($validated['submitted_by']), 'submitted_by');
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

    public function destroy(OvertimeRequest $overtimeRequest): RedirectResponse
    {
        $overtimeRequest->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request deleted.')]);

        return redirect()->route('overtime-requests.index');
    }
}

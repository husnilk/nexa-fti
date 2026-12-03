<?php

namespace App\Http\Controllers;

use App\Actions\AssignOvertimeApprovers;
use App\Actions\CheckOvertimeSchedule;
use App\Models\Employee;
use App\Models\OvertimeApprovalLog;
use App\Models\OvertimeRequest;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class PersonalOvertimeRequestController extends Controller
{
    public function __construct(
        private AssignOvertimeApprovers $assignApprovers,
        private CheckOvertimeSchedule $schedule,
    ) {
        $this->middleware('permission:personal.manage');
    }

    /** The statuses an overtime request can have, in the order the filter lists them. */
    private const STATUSES = ['pending', 'approved', 'rejected', 'completed', 'cancelled'];

    /**
     * Overtime requests the signed-in employee submitted or is a member of,
     * newest first, searchable by number, title or description and filterable
     * by status.
     */
    public function index(Request $request): Response
    {
        $employee = $this->currentEmployee();

        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';

        $overtimeRequests = $this->involving($employee)
            ->with(['requester:id,name,emp_number'])
            ->withCount('members')
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('request_number', 'like', "%{$search}%")
                ->orWhere('title', 'like', "%{$search}%")
                ->orWhere('description', 'like', "%{$search}%")))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $counts = $this->involving($employee)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('personal-overtime-requests/index', [
            'overtimeRequests' => $overtimeRequests,
            'summary' => [
                'pending' => (int) $counts->get('pending', 0),
                'approved' => (int) $counts->get('approved', 0),
                'completed' => (int) $counts->get('completed', 0),
                'rejected' => (int) $counts->get('rejected', 0),
            ],
            'currentEmployeeId' => $employee->id,
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'per_page' => $perPage],
        ]);
    }

    public function create(): Response
    {
        $employee = $this->currentEmployee();

        return Inertia::render('personal-overtime-requests/create', [
            'employees' => $this->memberOptions(),
            'currentEmployeeId' => $employee->id,
            'approvalRoute' => $this->approvalRoute($employee),
            'scheduleRules' => $this->schedule->rules(today()),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        $validated = $request->validate($this->rules());
        [$plannedStart, $plannedEnd] = $this->plannedPeriod($validated);
        $this->schedule->handle($plannedStart, $plannedEnd, $validated['members']);

        $requestNumber = 'OT-'.date('Ymd').'-'.strtoupper(bin2hex(random_bytes(2)));

        DB::transaction(function () use ($validated, $employee, $requestNumber, $plannedStart, $plannedEnd) {
            $overtimeRequest = OvertimeRequest::create([
                'request_number' => $requestNumber,
                'title' => $validated['title'],
                'description' => $validated['description'],
                'request_date' => $validated['request_date'],
                'planned_start_time' => $plannedStart,
                'planned_end_time' => $plannedEnd,
                'submitted_by' => $employee->id,
                'status' => 'pending',
                'submitted_at' => now(),
            ]);

            foreach ($validated['members'] as $memberData) {
                $overtimeRequest->members()->create([
                    'employee_id' => $memberData['employee_id'],
                    'role' => $memberData['role'] ?? null,
                    'job_desc' => $memberData['job_desc'],
                    'planned_hours' => $memberData['planned_hours'],
                ]);
            }

            $this->assignApprovers->handle($overtimeRequest, $employee);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request submitted successfully.')]);

        return redirect()->route('personal-overtime-requests.index');
    }

    public function show(OvertimeRequest $personalOvertimeRequest): Response
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        $isMember = $personalOvertimeRequest->members()->where('employee_id', $employee->id)->exists();
        $isSubmitter = $personalOvertimeRequest->submitted_by === $employee->id;

        if (! $isSubmitter && ! $isMember) {
            abort(403, __('You are not authorized to view this overtime request.'));
        }

        $personalOvertimeRequest->load(['requester', 'approver', 'members.employee', 'approvalLogs.approver']);

        return Inertia::render('personal-overtime-requests/show', [
            'overtimeRequest' => $personalOvertimeRequest,
            'currentEmployeeId' => $employee->id,
            'canModify' => $isSubmitter && $this->isEditable($personalOvertimeRequest),
        ]);
    }

    public function edit(OvertimeRequest $personalOvertimeRequest): Response
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        if ($personalOvertimeRequest->submitted_by !== $employee->id) {
            abort(403, __('You are not authorized to edit this overtime request.'));
        }

        if (! $this->isEditable($personalOvertimeRequest)) {
            abort(400, __('Only pending overtime requests no approver has decided on yet can be modified.'));
        }

        $personalOvertimeRequest->load('members');

        return Inertia::render('personal-overtime-requests/edit', [
            'overtimeRequest' => $personalOvertimeRequest,
            'employees' => $this->memberOptions(),
            'currentEmployeeId' => $employee->id,
            'scheduleRules' => $this->schedule->rules(min(today(), $personalOvertimeRequest->request_date)),
        ]);
    }

    public function update(Request $request, OvertimeRequest $personalOvertimeRequest): RedirectResponse
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        if ($personalOvertimeRequest->submitted_by !== $employee->id) {
            abort(403, __('You are not authorized to update this overtime request.'));
        }

        if (! $this->isEditable($personalOvertimeRequest)) {
            abort(400, __('Only pending overtime requests no approver has decided on yet can be modified.'));
        }

        $validated = $request->validate($this->rules());
        [$plannedStart, $plannedEnd] = $this->plannedPeriod($validated);
        $this->schedule->handle($plannedStart, $plannedEnd, $validated['members']);

        DB::transaction(function () use ($validated, $personalOvertimeRequest, $plannedStart, $plannedEnd) {
            $personalOvertimeRequest->update([
                'title' => $validated['title'],
                'description' => $validated['description'],
                'request_date' => $validated['request_date'],
                'planned_start_time' => $plannedStart,
                'planned_end_time' => $plannedEnd,
            ]);

            $personalOvertimeRequest->members()->delete();

            foreach ($validated['members'] as $memberData) {
                $personalOvertimeRequest->members()->create([
                    'employee_id' => $memberData['employee_id'],
                    'role' => $memberData['role'] ?? null,
                    'job_desc' => $memberData['job_desc'],
                    'planned_hours' => $memberData['planned_hours'],
                ]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request updated successfully.')]);

        return redirect()->route('personal-overtime-requests.show', $personalOvertimeRequest->id);
    }

    public function destroy(OvertimeRequest $personalOvertimeRequest): RedirectResponse
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        if ($personalOvertimeRequest->submitted_by !== $employee->id) {
            abort(403, __('You are not authorized to delete this overtime request.'));
        }

        if (! $this->isEditable($personalOvertimeRequest)) {
            abort(400, __('Only pending overtime requests no approver has decided on yet can be cancelled.'));
        }

        $personalOvertimeRequest->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Overtime request cancelled and deleted successfully.')]);

        return redirect()->route('personal-overtime-requests.index');
    }

    public function report(OvertimeRequest $personalOvertimeRequest): RedirectResponse
    {
        return redirect()->route('personal-overtime-requests.show', $personalOvertimeRequest->id);
    }

    public function complete(Request $request, OvertimeRequest $personalOvertimeRequest): RedirectResponse
    {
        return redirect()->route('personal-overtime-requests.show', $personalOvertimeRequest->id);
    }

    public function myReport(OvertimeRequest $personalOvertimeRequest): RedirectResponse
    {
        return redirect()->route('personal-overtime-requests.show', $personalOvertimeRequest->id);
    }

    public function storeMyReport(Request $request, OvertimeRequest $personalOvertimeRequest): RedirectResponse
    {
        $employee = auth()->user()->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        $member = $personalOvertimeRequest->members()->where('employee_id', $employee->id)->first();

        if (! $member) {
            abort(403, __('You are not a member of this overtime request.'));
        }

        if ($personalOvertimeRequest->status !== 'approved') {
            abort(400, __('Overtime report can only be submitted for approved requests.'));
        }

        $validated = $request->validate([
            'actual_start_time' => 'required|date',
            'actual_end_time' => 'required|date|after:actual_start_time',
            'actual_hours' => 'required|numeric|min:0.5',
            'activity' => 'required|string',
            'outcome' => 'required|string',
        ]);

        DB::transaction(function () use ($personalOvertimeRequest, $member, $validated) {
            $member->update([
                'actual_start_time' => $validated['actual_start_time'],
                'actual_end_time' => $validated['actual_end_time'],
                'actual_hours' => $validated['actual_hours'],
                'activity' => $validated['activity'],
                'outcome' => $validated['outcome'],
            ]);

            // Check if all members have reported their actual hours
            $allReported = ! $personalOvertimeRequest->members()
                ->whereNull('actual_hours')
                ->exists();

            if ($allReported) {
                $personalOvertimeRequest->update([
                    'status' => 'completed',
                ]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Your overtime report submitted successfully.')]);

        return redirect()->route('personal-overtime-requests.show', $personalOvertimeRequest->id);
    }

    /**
     * Whether the requester may still change or cancel the request: it is
     * pending and no approver has decided on it yet. A level approved
     * automatically does not count as a decision.
     */
    private function isEditable(OvertimeRequest $overtimeRequest): bool
    {
        return $overtimeRequest->status === 'pending'
            && ! $overtimeRequest->approvalLogs()
                ->where('status', '!=', OvertimeApprovalLog::STATUS_PENDING)
                ->where('is_automatic', false)
                ->exists();
    }

    /**
     * Who will approve the employee's overtime, shown on the request form.
     *
     * @return array{level1: ?array<string, mixed>, level2: ?array<string, mixed>, level1Automatic: bool, error: ?string}
     */
    private function approvalRoute(Employee $employee): array
    {
        $route = $this->assignApprovers->route($employee);

        return [
            'level1' => $route['level1']?->only(['id', 'name', 'emp_number']),
            'level2' => $route['level2']?->only(['id', 'name', 'emp_number']),
            'level1Automatic' => $route['level1Automatic'],
            'error' => $route['error'],
        ];
    }

    /**
     * Validation rules shared by store and update. The planned start and end
     * are clock times on the overtime date.
     *
     * @return array<string, mixed>
     */
    private function rules(): array
    {
        return [
            'title' => 'required|string|max:255',
            'description' => 'required|string',
            'request_date' => 'required|date',
            'planned_start_time' => 'required|date_format:H:i',
            'planned_end_time' => 'required|date_format:H:i|different:planned_start_time',
            'members' => 'required|array|min:1',
            'members.*.employee_id' => 'required|distinct|exists:employees,id',
            'members.*.role' => 'nullable|string|max:255',
            'members.*.job_desc' => 'required|string',
            'members.*.planned_hours' => 'required|numeric|min:0.5',
        ];
    }

    /**
     * The planned start and end as datetimes on the overtime date. An end time
     * earlier than the start time runs past midnight into the next day.
     *
     * @param  array{request_date: string, planned_start_time: string, planned_end_time: string}  $validated
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    private function plannedPeriod(array $validated): array
    {
        $date = CarbonImmutable::parse($validated['request_date'])->toDateString();
        $start = CarbonImmutable::parse("{$date} {$validated['planned_start_time']}");
        $end = CarbonImmutable::parse("{$date} {$validated['planned_end_time']}");

        return [$start, $end->lessThan($start) ? $end->addDay() : $end];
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

    /**
     * Overtime requests the employee submitted or is a member of.
     *
     * @return Builder<OvertimeRequest>
     */
    private function involving(Employee $employee): Builder
    {
        return OvertimeRequest::query()->where(fn (Builder $query) => $query
            ->where('submitted_by', $employee->id)
            ->orWhereHas('members', fn (Builder $query) => $query->where('employee_id', $employee->id)));
    }

    /**
     * Active employees who can be picked as team members.
     *
     * @return Collection<int, Employee>
     */
    private function memberOptions(): Collection
    {
        return Employee::query()
            ->where('status', Employee::STATUS_ACTIVE)
            ->orderBy('name')
            ->get(['id', 'name', 'emp_number']);
    }
}

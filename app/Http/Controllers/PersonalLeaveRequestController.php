<?php

namespace App\Http\Controllers;

use App\Actions\CountLeaveDays;
use App\Actions\GetLeaveQuota;
use App\Actions\MakeLeaveRequestForm;
use App\Actions\SummarizeLeaveEmployee;
use App\Models\Employee;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PersonalLeaveRequestController extends Controller
{
    /** The statuses a leave request can have, in the order the filter lists them. */
    private const STATUSES = ['draft', 'pending', 'approved', 'rejected', 'postponed', 'cancelled'];

    public function __construct()
    {
        $this->middleware('permission:personal.manage');
    }

    /**
     * The signed-in employee's own leave requests, newest first, searchable by
     * leave type or reason and filterable by status.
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
            ->withQueryString()
            ->through(fn (LeaveRequest $leaveRequest): array => [
                ...$leaveRequest->toArray(),
                'can' => ['edit' => $leaveRequest->isEditable(), 'cancel' => $leaveRequest->isCancellable()],
            ]);

        $counts = LeaveRequest::query()
            ->where('employee_id', $employee->id)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('personal-leave-requests/index', [
            'leaveRequests' => $leaveRequests,
            'summary' => [
                'draft' => (int) $counts->get('draft', 0),
                'pending' => (int) $counts->get('pending', 0),
                'approved' => (int) $counts->get('approved', 0),
                'rejected' => (int) $counts->get('rejected', 0),
                'days_taken_this_year' => (int) LeaveRequest::query()
                    ->where('employee_id', $employee->id)
                    ->where('status', 'approved')
                    ->whereYear('start_date', today()->year)
                    ->sum('total_days'),
            ],
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'per_page' => $perPage],
        ]);
    }

    /**
     * The form for a new leave request.
     */
    public function create(GetLeaveQuota $quota): Response
    {
        return Inertia::render('personal-leave-requests/create', $this->formProps($this->currentEmployee(), $quota));
    }

    /**
     * Save a new leave request, as a draft or submitted for approval; see save().
     */
    public function store(Request $request, CountLeaveDays $countDays, GetLeaveQuota $quota): RedirectResponse
    {
        $employee = $this->currentEmployee();
        $leaveRequest = new LeaveRequest(['employee_id' => $employee->id, 'status' => LeaveRequest::STATUS_DRAFT]);

        $this->save($request, $employee, $leaveRequest, $countDays, $quota);

        return redirect()->route('personal-leave-requests.index');
    }

    /**
     * The form for changing a draft, or a submitted request no approver has
     * acted on yet.
     */
    public function edit(LeaveRequest $personalLeaveRequest, GetLeaveQuota $quota): Response|RedirectResponse
    {
        $employee = $this->currentEmployee();
        $this->ensureOwn($personalLeaveRequest, $employee);

        if (! $personalLeaveRequest->isEditable()) {
            return $this->notEditable($personalLeaveRequest);
        }

        return Inertia::render('personal-leave-requests/edit', [
            ...$this->formProps($employee, $quota, $personalLeaveRequest),
            'leaveRequest' => [
                'id' => $personalLeaveRequest->id,
                'status' => $personalLeaveRequest->status,
                'leave_type_id' => $personalLeaveRequest->leave_type_id,
                'start_date' => $personalLeaveRequest->start_date->toDateString(),
                'end_date' => $personalLeaveRequest->end_date->toDateString(),
                'reason' => $personalLeaveRequest->reason,
                'address_leave' => $personalLeaveRequest->address_leave,
                'contact_leave' => $personalLeaveRequest->contact_leave,
                'approver_level_2_id' => $personalLeaveRequest->level_2_approver_id
                    ?? $personalLeaveRequest->leaveApprovals()->where('level', 2)->value('approver_id'),
                'attachment' => $personalLeaveRequest->attachment,
            ],
        ]);
    }

    /**
     * Change a draft or a submitted request no approver has acted on yet; see save().
     */
    public function update(Request $request, LeaveRequest $personalLeaveRequest, CountLeaveDays $countDays, GetLeaveQuota $quota): RedirectResponse
    {
        $employee = $this->currentEmployee();
        $this->ensureOwn($personalLeaveRequest, $employee);

        if (! $personalLeaveRequest->isEditable()) {
            return $this->notEditable($personalLeaveRequest);
        }

        $this->save($request, $employee, $personalLeaveRequest, $countDays, $quota);

        return redirect()->route('personal-leave-requests.show', $personalLeaveRequest);
    }

    /**
     * Cancel a draft or a request still awaiting approval. Its approval steps
     * are kept for the record; approvers can no longer act on it.
     */
    public function cancel(LeaveRequest $personalLeaveRequest): RedirectResponse
    {
        $this->ensureOwn($personalLeaveRequest, $this->currentEmployee());

        if (! $personalLeaveRequest->isCancellable()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only a draft or a request awaiting approval can be cancelled.')]);

            return back();
        }

        $personalLeaveRequest->update([
            'status' => LeaveRequest::STATUS_CANCELLED,
            'cancelled_at' => now(),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave request cancelled.')]);

        return back();
    }

    /**
     * Fill and save a leave request from the form.
     *
     * With action "draft" (only for a new request or a draft) it is saved as a
     * draft: only the leave type and dates are required, the quota is not
     * checked and no approval steps are created. With action "submit" it goes
     * to approval: every field is checked, the days must fit the employee's
     * quota (see GetLeaveQuota), the direct supervisor approves first and the
     * chosen employee second. Either way the days are counted here (see
     * CountLeaveDays), not taken from the form.
     *
     * @throws ValidationException
     */
    private function save(Request $request, Employee $employee, LeaveRequest $leaveRequest, CountLeaveDays $countDays, GetLeaveQuota $quota): void
    {
        $canDraft = $leaveRequest->status === LeaveRequest::STATUS_DRAFT;
        $asDraft = $canDraft && $request->input('action') === 'draft';
        $leaveType = LeaveType::query()->find($request->integer('leave_type_id'));
        $needsAttachment = ! $asDraft && $leaveType?->requires_attachment && $leaveRequest->attachment === null;

        $validated = $request->validate([
            'action' => ['required', Rule::in($canDraft ? ['draft', 'submit'] : ['submit'])],
            'leave_type_id' => ['required', 'exists:leave_types,id'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'reason' => [$asDraft ? 'nullable' : 'required', 'string', 'max:2000'],
            'address_leave' => [$asDraft ? 'nullable' : 'required', 'string', 'max:255'],
            'contact_leave' => [$asDraft ? 'nullable' : 'required', 'string', 'max:50'],
            'approver_level_2_id' => [
                $asDraft ? 'nullable' : 'required',
                Rule::exists('employees', 'id')->where('status', Employee::STATUS_ACTIVE),
                Rule::notIn(array_filter([$employee->id, $employee->supervisor_id])),
            ],
            'attachment' => [Rule::requiredIf($needsAttachment), 'nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ], [
            'approver_level_2_id.not_in' => __('The level 2 approver must be someone other than you and your direct supervisor.'),
        ]);

        if (! $asDraft && $employee->supervisor_id === null) {
            throw ValidationException::withMessages([
                'approver_level_1_id' => __('You have no direct supervisor to approve the request. Ask HR to set your supervisor first.'),
            ]);
        }

        $totalDays = $countDays->handle($leaveType, $validated['start_date'], $validated['end_date']);

        if (! $asDraft) {
            $year = Carbon::parse($validated['start_date'])->year;
            $this->ensureFitsQuota($quota->handle($employee, $leaveType, $year, $leaveRequest->exists ? $leaveRequest : null), $validated, $totalDays);
        }

        DB::transaction(function () use ($request, $validated, $employee, $leaveRequest, $totalDays, $asDraft): void {
            if ($request->hasFile('attachment')) {
                if ($leaveRequest->attachment !== null) {
                    Storage::disk('public')->delete($leaveRequest->attachment);
                }

                $leaveRequest->attachment = $request->file('attachment')->store('leave-attachments', 'public');
            }

            $leaveRequest->fill([
                'leave_type_id' => $validated['leave_type_id'],
                'start_date' => $validated['start_date'],
                'end_date' => $validated['end_date'],
                'total_days' => $totalDays,
                'reason' => $validated['reason'] ?? null,
                'address_leave' => $validated['address_leave'] ?? null,
                'contact_leave' => $validated['contact_leave'] ?? null,
                'level_2_approver_id' => $validated['approver_level_2_id'] ?? null,
                'status' => $asDraft ? LeaveRequest::STATUS_DRAFT : LeaveRequest::STATUS_PENDING,
                'submitted_at' => $asDraft ? null : ($leaveRequest->submitted_at ?? now()),
            ])->save();

            if ($asDraft) {
                return;
            }

            // Every step is still pending here, so the approvers can simply be (re)assigned.
            foreach ([1 => $employee->supervisor_id, 2 => $validated['approver_level_2_id']] as $level => $approverId) {
                $leaveRequest->leaveApprovals()->updateOrCreate(
                    ['level' => $level],
                    ['approver_id' => $approverId, 'status' => 'pending'],
                );
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => match (true) {
            $asDraft => __('Leave request saved as draft.'),
            $leaveRequest->wasRecentlyCreated || $leaveRequest->wasChanged('submitted_at') => __('Leave request submitted successfully.'),
            default => __('Leave request updated.'),
        }]);
    }

    /**
     * The props of the create and edit forms: the employee's details, every
     * leave type with the employee's quota this year, the holidays and cuti
     * bersama the day count leaves out, the direct supervisor who approves
     * first and the employees who may approve second.
     *
     * @return array<string, mixed>
     */
    private function formProps(Employee $employee, GetLeaveQuota $quota, ?LeaveRequest $editing = null): array
    {
        $leaveTypes = LeaveType::query()->orderBy('name')->get();
        $today = today();

        return [
            'employee' => app(SummarizeLeaveEmployee::class)->handle($employee),
            'leaveTypes' => $leaveTypes->map(fn (LeaveType $type): array => $type->only([
                'id', 'code', 'name', 'description', 'default_quota', 'unit_quota', 'max_quota', 'rollover_quota', 'requires_attachment',
            ])),
            'quotas' => $quota->forTypes($employee, $leaveTypes, $today->year, $editing),
            'year' => $today->year,
            'holidays' => Holiday::query()
                ->whereBetween('date', [$today->copy()->startOfYear()->toDateString(), $today->copy()->addYear()->endOfYear()->toDateString()])
                ->orderBy('date')
                ->get(['date', 'name', 'is_collective_leave']),
            'supervisor' => $employee->supervisor?->only(['id', 'name', 'emp_number']),
            'approvers' => Employee::query()
                ->where('status', Employee::STATUS_ACTIVE)
                ->whereKeyNot(array_filter([$employee->id, $employee->supervisor_id]))
                ->with('organization:id,name')
                ->orderBy('name')
                ->get(['id', 'name', 'emp_number', 'organization_id']),
        ];
    }

    private function notEditable(LeaveRequest $leaveRequest): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'error', 'message' => __('This request can no longer be changed: an approver has already acted on it.')]);

        return redirect()->route('personal-leave-requests.show', $leaveRequest);
    }

    /** Requests are private to the employee who made them. */
    private function ensureOwn(LeaveRequest $leaveRequest, Employee $employee): void
    {
        abort_unless($leaveRequest->employee_id === $employee->id, 403, __('You are not authorized to view this leave request.'));
    }

    /**
     * Refuse a request that takes no working day, takes more days than the
     * quota has left, or lasts longer than a leave counted in months may.
     *
     * @param  array<string, mixed>  $quota  as given by GetLeaveQuota
     * @param  array<string, mixed>  $validated
     *
     * @throws ValidationException
     */
    private function ensureFitsQuota(array $quota, array $validated, int $totalDays): void
    {
        if ($totalDays < 1) {
            throw ValidationException::withMessages([
                'end_date' => __('The chosen dates fall only on weekends, holidays or cuti bersama.'),
            ]);
        }

        if (! $quota['limited']) {
            return;
        }

        if ($quota['unit'] === LeaveType::UNIT_MONTHS) {
            $lastDay = Carbon::parse($validated['start_date'])->addMonthsNoOverflow($quota['max_months'])->subDay();

            if (Carbon::parse($validated['end_date'])->greaterThan($lastDay)) {
                throw ValidationException::withMessages([
                    'end_date' => __('This leave may last at most :months months, until :date.', ['months' => $quota['max_months'], 'date' => $lastDay->toDateString()]),
                ]);
            }

            return;
        }

        if ($totalDays > $quota['available']) {
            throw ValidationException::withMessages([
                'end_date' => __('The request takes :days working days but only :available days of your quota are left.', ['days' => $totalDays, 'available' => $quota['available']]),
            ]);
        }
    }

    /** Download the employee's own leave request as the official leave form. */
    public function pdf(LeaveRequest $personalLeaveRequest, MakeLeaveRequestForm $form): HttpResponse
    {
        $this->ensureOwn($personalLeaveRequest, $this->currentEmployee());

        return $form->download($personalLeaveRequest);
    }

    public function show(LeaveRequest $personalLeaveRequest): Response
    {
        $employee = auth()->user()->employee;

        if (! $employee || $personalLeaveRequest->employee_id !== $employee->id) {
            abort(403, __('You are not authorized to view this leave request.'));
        }

        $personalLeaveRequest->load(['employee', 'leaveType', 'leaveApprovals.approver', 'levelTwoApprover:id,name']);

        return Inertia::render('personal-leave-requests/show', [
            'leaveRequest' => $personalLeaveRequest,
            'can' => [
                'edit' => $personalLeaveRequest->isEditable(),
                'cancel' => $personalLeaveRequest->isCancellable(),
            ],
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

<?php

namespace App\Actions;

use App\Models\Employee;
use App\Models\OvertimeApprovalLog;
use App\Models\OvertimeRequest;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/**
 * Works out who approves an employee's overtime and records that route on a
 * request.
 *
 * Level 1 is the requester's direct supervisor. Level 2 is the first
 * supervisor above that one who holds the `overtime.approval` permission.
 * A level 1 supervisor who holds the permission themselves is approved
 * automatically, so the request goes straight to level 2; when there is no
 * one above them, they are the only (and final) approver.
 */
class AssignOvertimeApprovers
{
    public const PERMISSION = 'overtime.approval';

    /**
     * The approval route for the employee's overtime, or the reason there is
     * none.
     *
     * @return array{level1: ?Employee, level2: ?Employee, level1Automatic: bool, error: ?string}
     */
    public function route(Employee $requester): array
    {
        $supervisor = $requester->supervisor;

        if ($supervisor === null) {
            return $this->failed(__('There is no direct supervisor to approve this overtime. Ask HR to set the supervisor first.'));
        }

        $supervisorCanApprove = $this->canApprove($supervisor);
        $finalApprover = $this->approverAbove($supervisor, [$requester->id, $supervisor->id]);

        if ($finalApprover === null) {
            return $supervisorCanApprove
                ? ['level1' => $supervisor, 'level2' => null, 'level1Automatic' => false, 'error' => null]
                : $this->failed(__('No supervisor above :name can approve overtime. Ask HR to complete the supervisor chain.', ['name' => $supervisor->name]));
        }

        return ['level1' => $supervisor, 'level2' => $finalApprover, 'level1Automatic' => $supervisorCanApprove, 'error' => null];
    }

    /**
     * Record the approval route on a newly submitted request. Throws a
     * validation error when the requester has no complete route.
     *
     * @throws ValidationException
     */
    public function handle(OvertimeRequest $overtimeRequest, Employee $requester, string $errorKey = 'approval'): void
    {
        $route = $this->route($requester);

        if ($route['error'] !== null) {
            throw ValidationException::withMessages([$errorKey => $route['error']]);
        }

        $overtimeRequest->approvalLogs()->create([
            'approver_id' => $route['level1']->id,
            'level' => 1,
            'status' => $route['level1Automatic'] ? OvertimeApprovalLog::STATUS_APPROVED : OvertimeApprovalLog::STATUS_PENDING,
            'is_automatic' => $route['level1Automatic'],
            'notes' => $route['level1Automatic'] ? __('Approved automatically: the supervisor holds overtime approval authority.') : null,
            'action_date' => $route['level1Automatic'] ? now() : null,
        ]);

        if ($route['level2'] !== null) {
            $overtimeRequest->approvalLogs()->create([
                'approver_id' => $route['level2']->id,
                'level' => 2,
                'status' => OvertimeApprovalLog::STATUS_PENDING,
            ]);
        }
    }

    /** Whether the employee's account holds the overtime approval permission, directly or through a role. */
    public function canApprove(Employee $employee): bool
    {
        return (bool) User::find($employee->id)?->checkPermissionTo(self::PERMISSION);
    }

    /**
     * The nearest supervisor above the given employee who can approve
     * overtime, skipping the employees already on the route.
     *
     * @param  list<string>  $excluded
     */
    private function approverAbove(Employee $employee, array $excluded): ?Employee
    {
        $candidate = $employee->supervisor;

        while ($candidate !== null && ! in_array($candidate->id, $excluded, true)) {
            if ($this->canApprove($candidate)) {
                return $candidate;
            }

            $excluded[] = $candidate->id;
            $candidate = $candidate->supervisor;
        }

        return null;
    }

    /** @return array{level1: null, level2: null, level1Automatic: false, error: string} */
    private function failed(string $error): array
    {
        return ['level1' => null, 'level2' => null, 'level1Automatic' => false, 'error' => $error];
    }
}

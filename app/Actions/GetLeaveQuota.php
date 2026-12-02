<?php

namespace App\Actions;

use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use Illuminate\Support\Carbon;

/**
 * How much of a leave type an employee may still take in a year.
 *
 * Only leave counted in days has a yearly quota: the type's default quota,
 * plus what was left of last year's quota up to the type's rollover quota
 * (only for an employee who had already joined by the start of last year),
 * capped at the type's maximum quota. Approved and pending requests starting
 * in the year use it up; drafts and cancelled requests do not. The request
 * being edited, if any, is left out so its own days are not counted twice.
 *
 * Leave counted in months, such as cuti besar, has no yearly quota: one
 * request may last at most the type's maximum (or default) quota in months.
 * A type with no quota at all, such as cuti bersama, is not limited.
 */
class GetLeaveQuota
{
    /** Request statuses that take up quota. */
    private const COUNTED_STATUSES = ['approved', 'pending'];

    /**
     * @return array{leave_type_id: int, unit: string, limited: bool, entitlement: int, rollover: int, used: int, available: ?int, max_months: ?int}
     */
    public function handle(Employee $employee, LeaveType $leaveType, int $year, ?LeaveRequest $except = null): array
    {
        $quota = [
            'leave_type_id' => $leaveType->id,
            'unit' => $leaveType->unit_quota,
            'limited' => false,
            'entitlement' => 0,
            'rollover' => 0,
            'used' => 0,
            'available' => null,
            'max_months' => null,
        ];

        if ($leaveType->unit_quota === LeaveType::UNIT_MONTHS) {
            $months = max($leaveType->max_quota, $leaveType->default_quota);

            return [...$quota, 'limited' => $months > 0, 'max_months' => $months > 0 ? $months : null];
        }

        if ($leaveType->default_quota <= 0) {
            return $quota;
        }

        $rollover = $this->rollover($employee, $leaveType, $year);
        $entitlement = $leaveType->default_quota + $rollover;

        if ($leaveType->max_quota > 0) {
            $entitlement = min($entitlement, $leaveType->max_quota);
        }

        $used = $this->used($employee, $leaveType, $year, except: $except);

        return [
            ...$quota,
            'limited' => true,
            'entitlement' => $entitlement,
            'rollover' => $rollover,
            'used' => $used,
            'available' => max(0, $entitlement - $used),
        ];
    }

    /**
     * The quotas of every leave type for the employee in the year, keyed by
     * leave type id.
     *
     * @param  iterable<LeaveType>  $leaveTypes
     * @return array<int, array<string, mixed>>
     */
    public function forTypes(Employee $employee, iterable $leaveTypes, int $year, ?LeaveRequest $except = null): array
    {
        $quotas = [];

        foreach ($leaveTypes as $leaveType) {
            $quotas[$leaveType->id] = $this->handle($employee, $leaveType, $year, $except);
        }

        return $quotas;
    }

    /**
     * Last year's unused quota that carries over, up to the rollover quota.
     */
    private function rollover(Employee $employee, LeaveType $leaveType, int $year): int
    {
        if ($leaveType->rollover_quota <= 0) {
            return 0;
        }

        $startOfLastYear = Carbon::create($year - 1, 1, 1);

        if ($employee->join_date === null || $employee->join_date->greaterThan($startOfLastYear)) {
            return 0;
        }

        $unused = $leaveType->default_quota - $this->used($employee, $leaveType, $year - 1, ['approved']);

        return max(0, min($leaveType->rollover_quota, $unused));
    }

    /**
     * Days taken by requests of the type starting in the year.
     *
     * @param  list<string>  $statuses
     */
    private function used(Employee $employee, LeaveType $leaveType, int $year, array $statuses = self::COUNTED_STATUSES, ?LeaveRequest $except = null): int
    {
        return (int) LeaveRequest::query()
            ->when($except, fn ($query) => $query->whereKeyNot($except->getKey()))
            ->where('employee_id', $employee->id)
            ->where('leave_type_id', $leaveType->id)
            ->whereIn('status', $statuses)
            ->whereYear('start_date', $year)
            ->sum('total_days');
    }
}

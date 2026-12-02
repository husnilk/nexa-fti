<?php

namespace App\Actions;

use App\Models\EmployeeAttendance;
use App\Models\LeaveRequest;

/**
 * Mark an approved leave in the employee's attendance: every day the leave
 * takes (working days, or calendar days for a leave counted in months) gets the
 * "leave" status, replacing whatever status that day had.
 */
class RecordLeaveAttendance
{
    public function __construct(private CountLeaveDays $countLeaveDays) {}

    /**
     * @return int The number of days marked as leave.
     */
    public function handle(LeaveRequest $leaveRequest): int
    {
        $leaveRequest->loadMissing('leaveType');

        $dates = $this->countLeaveDays->dates($leaveRequest->leaveType, $leaveRequest->start_date, $leaveRequest->end_date);
        $notes = __('Leave: :type', ['type' => $leaveRequest->leaveType->name]);

        foreach ($dates as $date) {
            $attendance = EmployeeAttendance::query()
                ->where('employee_id', $leaveRequest->employee_id)
                ->whereDate('date', $date)
                ->first() ?? new EmployeeAttendance(['employee_id' => $leaveRequest->employee_id, 'date' => $date]);

            $attendance->fill(['status' => 'leave', 'notes' => $notes])->save();
        }

        return count($dates);
    }
}

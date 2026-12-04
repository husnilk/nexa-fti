<?php

namespace App\Http\Controllers;

use App\Models\EmployeeAttendance;
use App\Models\Holiday;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The signed-in employee's own attendance, one month at a time: every day of
 * the month with the attendance recorded on it, read-only.
 */
class MyAttendanceController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:personal.view|personal.manage');
    }

    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $employee = $user->employee;

        if (! $employee) {
            abort(403, __('You do not have an employee profile associated with your user account.'));
        }

        $month = $request->query('month');
        $start = is_string($month) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month)
            ? CarbonImmutable::createFromFormat('!Y-m', $month)
            : CarbonImmutable::today()->startOfMonth();
        $end = $start->endOfMonth();

        return Inertia::render('my-attendances/index', [
            'attendances' => EmployeeAttendance::query()
                ->where('employee_id', $employee->id)
                ->whereDate('date', '>=', $start->toDateString())
                ->whereDate('date', '<=', $end->toDateString())
                ->orderBy('date')
                ->get(['id', 'employee_id', 'date', 'check_in', 'check_out', 'break_in', 'break_out', 'status', 'notes']),
            'holidays' => Holiday::query()
                ->whereDate('date', '>=', $start->toDateString())
                ->whereDate('date', '<=', $end->toDateString())
                ->orderBy('date')
                ->get(['date', 'name', 'is_collective_leave']),
            'employee' => $employee->only(['id', 'name', 'emp_number']),
            'filters' => ['month' => $start->format('Y-m')],
        ]);
    }
}

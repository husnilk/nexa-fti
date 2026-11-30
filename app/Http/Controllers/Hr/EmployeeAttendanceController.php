<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Http\Requests\EmployeeAttendanceStoreRequest;
use App\Http\Requests\EmployeeAttendanceUpdateRequest;
use App\Models\Employee;
use App\Models\EmployeeAttendance;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EmployeeAttendanceController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:hr.view')->only(['index', 'show']);
        $this->middleware('permission:hr.manage')->only(['store', 'update', 'destroy']);
    }

    public function index(Request $request): Response
    {
        $search = $request->input('search');
        $date = $request->input('date', now()->toDateString());

        $employeeAttendances = EmployeeAttendance::with('employee:id,name,emp_number')
            ->when($search, function ($query, $search) {
                $query->whereHas('employee', function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('emp_number', 'like', "%{$search}%");
                });
            })
            ->when($date, function ($query, $date) {
                $query->whereDate('date', $date);
            })
            ->latest()
            ->get();

        return Inertia::render('employee-attendances/index', [
            'attendances' => $employeeAttendances,
            'employees' => $this->employeeOptions(),
            'filters' => [
                'search' => $search,
                'date' => $date,
            ],
        ]);
    }

    public function store(EmployeeAttendanceStoreRequest $request): RedirectResponse
    {
        EmployeeAttendance::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Attendance record created successfully.')]);

        return back();
    }

    public function show(EmployeeAttendance $employeeAttendance): Response
    {
        return Inertia::render('employee-attendances/show', [
            'attendance' => $employeeAttendance->load('employee:id,name,emp_number'),
            'employees' => $this->employeeOptions(),
        ]);
    }

    public function update(EmployeeAttendanceUpdateRequest $request, EmployeeAttendance $employeeAttendance): RedirectResponse
    {
        $employeeAttendance->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Attendance record updated successfully.')]);

        return back();
    }

    public function destroy(EmployeeAttendance $employeeAttendance): RedirectResponse
    {
        $employeeAttendance->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Attendance record deleted successfully.')]);

        return redirect()->route('employee-attendances.index');
    }

    /**
     * The employees offered in the attendance form, active ones first by name.
     *
     * @return Collection<int, Employee>
     */
    private function employeeOptions(): Collection
    {
        return Employee::query()
            ->orderByDesc('status')
            ->orderBy('name')
            ->get(['id', 'name', 'emp_number']);
    }
}

<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEmployeeTypeRequest;
use App\Http\Requests\UpdateEmployeeTypeRequest;
use App\Models\EmployeeType;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class EmployeeTypeController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:employment.view')->only('index');
        $this->middleware('permission:employment.manage')->only(['store', 'update', 'destroy']);
    }

    public function index(): Response
    {
        $search = request('search');

        return Inertia::render('employee-types/index', [
            'employeeTypes' => EmployeeType::query()
                ->withCount('employmentTypes')
                ->when($search, function ($query, $search) {
                    $query->where(function ($query) use ($search) {
                        $query->where('name', 'like', "%{$search}%")
                            ->orWhere('description', 'like', "%{$search}%");
                    });
                })
                ->orderBy('name')
                ->get(),
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StoreEmployeeTypeRequest $request): RedirectResponse
    {
        EmployeeType::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employee type created.')]);

        return redirect()->route('employee-types.index');
    }

    public function update(UpdateEmployeeTypeRequest $request, EmployeeType $employeeType): RedirectResponse
    {
        $employeeType->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employee type updated.')]);

        return redirect()->route('employee-types.index');
    }

    public function destroy(EmployeeType $employeeType): RedirectResponse
    {
        if ($employeeType->employmentTypes()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This employee type is used by one or more employment types and cannot be deleted.')]);

            return redirect()->route('employee-types.index');
        }

        $employeeType->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employee type deleted.')]);

        return redirect()->route('employee-types.index');
    }
}

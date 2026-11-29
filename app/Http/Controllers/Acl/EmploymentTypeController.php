<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEmploymentTypeRequest;
use App\Http\Requests\UpdateEmploymentTypeRequest;
use App\Models\EmployeeType;
use App\Models\EmploymentContract;
use App\Models\EmploymentType;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class EmploymentTypeController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:employment.view')->only('index');
        $this->middleware('permission:employment.manage')->only(['store', 'update', 'destroy']);
    }

    public function index(): Response
    {
        $search = request('search');

        return Inertia::render('employment-types/index', [
            'employmentTypes' => EmploymentType::with(['employeeType', 'employmentContract'])
                ->withCount('employees')
                ->when($search, function ($query, $search) {
                    $query->where(function ($query) use ($search) {
                        $query->whereHas('employeeType', function ($q) use ($search) {
                            $q->where('name', 'like', "%{$search}%");
                        })->orWhereHas('employmentContract', function ($q) use ($search) {
                            $q->where('name', 'like', "%{$search}%");
                        });
                    });
                })
                ->latest()
                ->get(),
            'employeeTypes' => EmployeeType::orderBy('name')->get(['id', 'name']),
            'employmentContracts' => EmploymentContract::orderBy('id')->get(['id', 'name']),
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StoreEmploymentTypeRequest $request): RedirectResponse
    {
        EmploymentType::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employment type created.')]);

        return redirect()->route('employment-types.index');
    }

    public function update(UpdateEmploymentTypeRequest $request, EmploymentType $employmentType): RedirectResponse
    {
        $employmentType->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employment type updated.')]);

        return redirect()->route('employment-types.index');
    }

    public function destroy(EmploymentType $employmentType): RedirectResponse
    {
        if ($employmentType->employees()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This employment type is assigned to employees and cannot be deleted.')]);

            return redirect()->route('employment-types.index');
        }

        $employmentType->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employment type deleted.')]);

        return redirect()->route('employment-types.index');
    }
}

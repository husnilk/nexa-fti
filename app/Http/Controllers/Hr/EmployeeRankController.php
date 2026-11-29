<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\EmployeeRank;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EmployeeRankController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:hr.view')->only(['index']);
        $this->middleware('permission:hr.manage')->only(['store', 'update', 'destroy']);
    }

    public function index(Request $request): Response
    {
        $search = $request->input('search');

        $ranks = EmployeeRank::query()
            ->withCount('histories')
            ->when($search, function ($query, $search) {
                $query->where(function ($query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('code', 'like', "%{$search}%");
                });
            })
            ->orderBy('order', 'asc')
            ->get();

        return Inertia::render('hr/employee-ranks/index', [
            'ranks' => $ranks,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50', 'unique:employee_ranks,code'],
            'name' => ['required', 'string', 'max:255'],
            'order' => ['required', 'integer', 'min:0'],
            'description' => ['nullable', 'string'],
        ]);

        EmployeeRank::create($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employee rank created.')]);

        return redirect()->route('employee-ranks.index');
    }

    public function update(Request $request, EmployeeRank $employeeRank): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50', 'unique:employee_ranks,code,'.$employeeRank->id],
            'name' => ['required', 'string', 'max:255'],
            'order' => ['required', 'integer', 'min:0'],
            'description' => ['nullable', 'string'],
        ]);

        $employeeRank->update($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employee rank updated.')]);

        return redirect()->route('employee-ranks.index');
    }

    public function destroy(EmployeeRank $employeeRank): RedirectResponse
    {
        if ($employeeRank->histories()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This rank is recorded in employee rank histories and cannot be deleted.')]);

            return redirect()->route('employee-ranks.index');
        }

        $employeeRank->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employee rank deleted.')]);

        return redirect()->route('employee-ranks.index');
    }
}

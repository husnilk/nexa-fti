<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEmploymentContractRequest;
use App\Http\Requests\UpdateEmploymentContractRequest;
use App\Models\EmploymentContract;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class EmploymentContractController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:employment.view')->only('index');
        $this->middleware('permission:employment.manage')->only(['store', 'update', 'destroy']);
    }

    public function index(): Response
    {
        return Inertia::render('employment-contracts/index', [
            'employmentContracts' => EmploymentContract::query()
                ->withCount('employmentTypes')
                ->orderBy('id')
                ->get(),
        ]);
    }

    public function store(StoreEmploymentContractRequest $request): RedirectResponse
    {
        EmploymentContract::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employment contract created.')]);

        return redirect()->route('employment-contracts.index');
    }

    public function update(UpdateEmploymentContractRequest $request, EmploymentContract $employmentContract): RedirectResponse
    {
        $employmentContract->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employment contract updated.')]);

        return redirect()->route('employment-contracts.index');
    }

    public function destroy(EmploymentContract $employmentContract): RedirectResponse
    {
        if ($employmentContract->employmentTypes()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This contract is used by one or more employment types and cannot be deleted.')]);

            return redirect()->route('employment-contracts.index');
        }

        $employmentContract->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Employment contract deleted.')]);

        return redirect()->route('employment-contracts.index');
    }
}

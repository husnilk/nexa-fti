<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEmployeeAccountRequest;
use App\Models\Account;
use App\Models\EmployeeAccount;
use Illuminate\Http\RedirectResponse;

/**
 * Link employees to an account with their id in it (hr.admin).
 */
class EmployeeAccountController extends Controller
{
    public function store(StoreEmployeeAccountRequest $request, Account $account): RedirectResponse
    {
        $account->employeeAccounts()->create($request->validated());

        return back()->with('success', __('Employee linked to the account.'));
    }

    public function update(StoreEmployeeAccountRequest $request, Account $account, EmployeeAccount $employeeAccount): RedirectResponse
    {
        $employeeAccount->update($request->validated());

        return back()->with('success', __('Account ID updated successfully.'));
    }

    public function destroy(Account $account, EmployeeAccount $employeeAccount): RedirectResponse
    {
        $employeeAccount->delete();

        return back()->with('success', __('Employee unlinked from the account.'));
    }
}

<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAccountRequest;
use App\Models\Account;
use App\Models\Employee;
use App\Models\EmployeeAccount;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Accounts employees hold in other systems and the employees holding each
 * (hr.admin).
 */
class AccountController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('accounts/index', [
            'accounts' => Account::query()
                ->withCount('employeeAccounts')
                ->orderBy('name')
                ->get(['id', 'name', 'logo', 'server_url', 'updated_at'])
                ->map(fn (Account $account): array => [
                    ...$account->toArray(),
                    'is_sister' => $account->isSister(),
                ]),
            'employeeCount' => Employee::query()->where('status', Employee::STATUS_ACTIVE)->count(),
        ]);
    }

    /**
     * The employees holding an account, searchable by name, NIP or account ID.
     */
    public function show(Request $request, Account $account): Response
    {
        $search = trim((string) $request->query('search', ''));

        $holders = $account->employeeAccounts()
            ->join('employees', 'employees.id', '=', 'employee_account.employee_id')
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('employees.name', 'like', "%{$search}%")
                ->orWhere('employees.emp_number', 'like', "%{$search}%")
                ->orWhere('employee_account.employee_account_id', 'like', "%{$search}%")))
            ->with('employee:id,name,emp_number,organization_id', 'employee.organization:id,name')
            ->orderBy('employees.name')
            ->select('employee_account.*')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (EmployeeAccount $link) => [
                'id' => $link->id,
                'employee_account_id' => $link->employee_account_id,
                'employee' => $link->employee,
                'updated_at' => $link->updated_at,
            ]);

        return Inertia::render('accounts/show', [
            'account' => [
                ...$account->loadCount('employeeAccounts')->only(['id', 'name', 'logo_url', 'server_url', 'employee_accounts_count']),
                'is_sister' => $account->isSister(),
            ],
            'holders' => $holders,
            'employees' => Employee::query()
                ->where('status', Employee::STATUS_ACTIVE)
                ->whereDoesntHave('accounts', fn (Builder $query) => $query->whereKey($account->id))
                ->with('organization:id,name')
                ->orderBy('name')
                ->get(['id', 'name', 'emp_number', 'organization_id']),
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StoreAccountRequest $request): RedirectResponse
    {
        Account::create([
            'name' => $request->validated('name'),
            'server_url' => $request->validated('server_url'),
            'logo' => $request->file('logo')?->store(Account::LOGO_DIRECTORY, 'public'),
        ]);

        return back()->with('success', __('Account added successfully.'));
    }

    /**
     * Change the account's name and server URL, and replace or remove its logo.
     */
    public function update(StoreAccountRequest $request, Account $account): RedirectResponse
    {
        $data = [
            'name' => $request->validated('name'),
            'server_url' => $request->validated('server_url'),
        ];

        if ($request->hasFile('logo') || $request->boolean('remove_logo')) {
            $account->deleteLogo();
            $data['logo'] = $request->file('logo')?->store(Account::LOGO_DIRECTORY, 'public');
        }

        $account->update($data);

        return back()->with('success', __('Account updated successfully.'));
    }

    /**
     * Delete an account together with its links to employees.
     */
    public function destroy(Account $account): RedirectResponse
    {
        $account->delete();

        return redirect()->route('accounts.index')->with('success', __('Account deleted successfully.'));
    }
}

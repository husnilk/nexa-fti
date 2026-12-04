<?php

namespace App\Http\Controllers\Hr;

use App\Actions\SyncEmployeeFromSister;
use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Employee;
use App\Models\EmployeeAccount;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use RuntimeException;

/**
 * Synchronize an employee's data from one of the accounts linked to them.
 * Only SISTER is supported for now.
 */
class EmployeeSyncController extends Controller
{
    /**
     * The accounts that can synchronize employee data.
     *
     * @var list<string>
     */
    public const SYNCABLE = [Account::SISTER];

    public function store(Employee $employee, Account $account, SyncEmployeeFromSister $syncFromSister): RedirectResponse
    {
        abort_unless(
            EmployeeAccount::query()->where('employee_id', $employee->id)->where('account_id', $account->id)->exists(),
            404,
        );

        if (! in_array($account->name, self::SYNCABLE, true)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Synchronization with :account is not supported.', ['account' => $account->name])]);

            return back();
        }

        try {
            $result = $syncFromSister->handle($employee);
        } catch (QueryException $exception) {
            throw $exception;
        } catch (RuntimeException $exception) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $exception->getMessage()]);

            return back();
        }

        $message = __('Synchronized :name with SISTER: :education education, :functional functional position, :ranks rank and :positions additional assignment records.', [
            'name' => $employee->name,
            'education' => $result['education'],
            'functional' => $result['functional_positions'],
            'ranks' => $result['ranks'],
            'positions' => $result['positions'],
        ]);

        if ($result['skipped'] !== []) {
            $message .= ' '.__('Skipped, not found in the reference data: :values.', ['values' => implode(', ', $result['skipped'])]);
        }

        Inertia::flash('toast', ['type' => $result['skipped'] === [] ? 'success' : 'warning', 'message' => $message]);

        return back();
    }
}

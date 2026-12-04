<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\Employee;
use Illuminate\Database\Seeder;

class AccountSeeder extends Seeder
{
    /**
     * A few accounts, each held by some employees.
     */
    public function run(): void
    {
        $employees = Employee::query()->pluck('id');

        foreach (['SSO Unand', 'SISTER', 'Bank Nagari'] as $name) {
            $account = Account::firstOrCreate(['name' => $name]);

            $employees->shuffle()->take(intdiv($employees->count(), 2))
                ->each(fn (string $employeeId) => $account->employeeAccounts()->firstOrCreate(
                    ['employee_id' => $employeeId],
                    ['employee_account_id' => fake()->unique()->numerify('##########')],
                ));
        }
    }
}

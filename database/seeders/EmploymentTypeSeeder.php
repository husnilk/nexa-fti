<?php

namespace Database\Seeders;

use App\Models\EmployeeType;
use App\Models\EmploymentContract;
use App\Models\EmploymentType;
use Illuminate\Database\Seeder;

class EmploymentTypeSeeder extends Seeder
{
    /**
     * Pair every seeded employee type with every employment contract, instead
     * of creating random employee types through the factory.
     */
    public function run(): void
    {
        $contractIds = EmploymentContract::query()->pluck('id');

        EmployeeType::query()->pluck('id')->each(function (string $employeeTypeId) use ($contractIds): void {
            foreach ($contractIds as $contractId) {
                EmploymentType::query()->firstOrCreate([
                    'employee_type_id' => $employeeTypeId,
                    'employment_contract_id' => $contractId,
                ]);
            }
        });
    }
}

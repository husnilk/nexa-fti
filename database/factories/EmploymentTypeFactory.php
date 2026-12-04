<?php

namespace Database\Factories;

use App\Models\EmployeeType;
use App\Models\EmploymentType;
use Database\Seeders\EmployeeTypeSeeder;
use Database\Seeders\EmploymentContractSeeder;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EmploymentType>
 */
class EmploymentTypeFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            // Reuse the faculty's employee types (see EmployeeTypeSeeder) instead of inventing new ones.
            'employee_type_id' => fn (): string => EmployeeType::query()->firstOrCreate([
                'name' => fake()->randomElement(array_keys(EmployeeTypeSeeder::TYPES)),
            ])->id,
            'employment_contract_id' => fn (): int => EmploymentContractSeeder::findOrCreate(
                fake()->randomElement(array_keys(EmploymentContractSeeder::CONTRACTS)),
            )->id,
        ];
    }
}

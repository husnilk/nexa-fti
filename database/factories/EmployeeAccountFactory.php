<?php

namespace Database\Factories;

use App\Models\Account;
use App\Models\Employee;
use App\Models\EmployeeAccount;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EmployeeAccount>
 */
class EmployeeAccountFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'account_id' => Account::factory(),
            'employee_id' => Employee::factory(),
            'employee_account_id' => fake()->unique()->numerify('##########'),
        ];
    }
}

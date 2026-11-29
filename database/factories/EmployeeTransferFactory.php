<?php

namespace Database\Factories;

use App\Models\Employee;
use App\Models\EmployeeTransfer;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EmployeeTransfer>
 */
class EmployeeTransferFactory extends Factory
{
    /**
     * A pending transfer of an employee from their organization to another.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'employee_id' => Employee::factory(),
            'original_organization_id' => fn (array $attributes) => Employee::find($attributes['employee_id'])->organization_id
                ?? Organization::factory()->create()->id,
            'destination_organization_id' => Organization::factory(),
            'transfer_date' => fake()->dateTimeBetween('now', '+3 months')->format('Y-m-d'),
            'decree_number' => fake()->bothify('SK/###/UN16/KP/????'),
            'requested_by' => User::factory(),
            'requested_at' => now(),
        ];
    }

    public function approved(): static
    {
        return $this->state(fn () => ['approved_by' => User::factory(), 'approved_at' => now()]);
    }

    public function rejected(): static
    {
        return $this->state(fn () => [
            'rejected_by' => User::factory(),
            'rejected_at' => now(),
            'rejected_reason' => fake()->sentence(),
        ]);
    }

    public function cancelled(): static
    {
        return $this->state(fn () => ['cancelled_at' => now()]);
    }
}

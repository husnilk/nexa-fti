<?php

namespace Database\Factories;

use App\Models\Employee;
use Illuminate\Database\Eloquent\Factories\Factory;

class EquipmentProcurementFactory extends Factory
{
    /**
     * Define the model's default state.
     */
    public function definition(): array
    {
        return [
            'procurement_number' => 'PRC-'.fake()->unique()->numerify('####-####'),
            'title' => fake()->sentence(4),
            'description' => fake()->text(),
            'requested_by' => Employee::factory(),
            'request_date' => fake()->date(),
            'status' => 'pending',
            'approved_by' => null,
            'approved_at' => null,
        ];
    }
}

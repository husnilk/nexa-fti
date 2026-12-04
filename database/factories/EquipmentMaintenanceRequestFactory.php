<?php

namespace Database\Factories;

use App\Models\Employee;
use App\Models\Equipment;
use Illuminate\Database\Eloquent\Factories\Factory;

class EquipmentMaintenanceRequestFactory extends Factory
{
    /**
     * Define the model's default state.
     */
    public function definition(): array
    {
        return [
            'equipment_id' => Equipment::factory(),
            'reported_by' => Employee::factory(),
            'report_date' => fake()->date(),
            'problem_description' => fake()->text(),
            'priority' => fake()->randomElement(['low', 'medium', 'high']),
            'status' => 'open',
            'notes' => fake()->text(),
            'photo' => null,
            'estimated_cost' => null,
            'actual_cost' => null,
            'reported_by_id' => fn (array $attributes) => $attributes['reported_by'],
        ];
    }
}

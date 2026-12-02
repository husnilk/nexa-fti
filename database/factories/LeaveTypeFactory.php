<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class LeaveTypeFactory extends Factory
{
    /**
     * Define the model's default state.
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'code' => fake()->word(),
            'description' => fake()->text(),
            'default_quota' => fake()->numberBetween(0, 12),
            'unit_quota' => 'DAYS',
            'max_quota' => fn (array $attributes): int => $attributes['default_quota'],
            'rollover_quota' => 0,
            'requires_attachment' => fake()->boolean(),
        ];
    }
}

<?php

namespace Database\Factories;

use App\Models\Employee;
use App\Models\Room;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

class RoomUsageFactory extends Factory
{
    /**
     * Define the model's default state.
     */
    public function definition(): array
    {
        $start = fake()->randomElement(['08:00', '09:30', '13:00', '15:00']);

        return [
            'room_id' => Room::factory(),
            'user_id' => User::factory(),
            'date' => fake()->dateTimeBetween('-1 month', '+1 month')->format('Y-m-d'),
            'start_time' => $start,
            'end_time' => Carbon::parse($start)->addHours(2)->format('H:i'),
            'purpose' => fake()->word(),
            'status' => fake()->randomElement(['requested', 'approved', 'rejected', 'completed']),
            'approved_by_id' => Employee::factory(),
        ];
    }
}

<?php

namespace Database\Seeders;

use App\Models\Lecturer;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Sequence;
use Illuminate\Database\Seeder;

class StudentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $factory = Student::factory()->count(10);
        $advisorIds = Lecturer::query()->inRandomOrder()->limit(10)->pluck('id');

        // Reuse the seeded lecturers as advisors instead of creating fake ones.
        if ($advisorIds->isNotEmpty()) {
            $factory = $factory->state(new Sequence(
                ...$advisorIds->map(fn (string $id): array => ['advisor_id' => $id])->all(),
            ));
        }

        $factory->create();
    }
}

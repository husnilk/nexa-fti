<?php

namespace Database\Seeders;

use App\Models\EmployeeRank;
use Illuminate\Database\Seeder;

class EmployeeRankSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $ranks = [
            ['code' => 'I/a', 'name' => 'Juru Muda', 'order' => 1, 'description' => 'Golongan I/a'],
            ['code' => 'I/b', 'name' => 'Juru Muda Tingkat I', 'order' => 2, 'description' => 'Golongan I/b'],
            ['code' => 'I/c', 'name' => 'Juru', 'order' => 3, 'description' => 'Golongan I/c'],
            ['code' => 'I/d', 'name' => 'Juru Tingkat I', 'order' => 4, 'description' => 'Golongan I/d'],
            ['code' => 'II/a', 'name' => 'Pengatur Muda', 'order' => 5, 'description' => 'Golongan II/a'],
            ['code' => 'II/b', 'name' => 'Pengatur Muda Tingkat I', 'order' => 6, 'description' => 'Golongan II/b'],
            ['code' => 'II/c', 'name' => 'Pengatur', 'order' => 7, 'description' => 'Golongan II/c'],
            ['code' => 'II/d', 'name' => 'Pengatur Tingkat I', 'order' => 8, 'description' => 'Golongan II/d'],
            ['code' => 'III/a', 'name' => 'Penata Muda', 'order' => 9, 'description' => 'Golongan III/a'],
            ['code' => 'III/b', 'name' => 'Penata Muda Tingkat I', 'order' => 10, 'description' => 'Golongan III/b'],
            ['code' => 'III/c', 'name' => 'Penata', 'order' => 11, 'description' => 'Golongan III/c'],
            ['code' => 'III/d', 'name' => 'Penata Tingkat I', 'order' => 12, 'description' => 'Golongan III/d'],
            ['code' => 'IV/a', 'name' => 'Pembina', 'order' => 13, 'description' => 'Golongan IV/a'],
            ['code' => 'IV/b', 'name' => 'Pembina Tingkat I', 'order' => 14, 'description' => 'Golongan IV/b'],
            ['code' => 'IV/c', 'name' => 'Pembina Utama Muda', 'order' => 15, 'description' => 'Golongan IV/c'],
            ['code' => 'IV/d', 'name' => 'Pembina Utama Madya', 'order' => 16, 'description' => 'Golongan IV/d'],
            ['code' => 'IV/e', 'name' => 'Pembina Utama', 'order' => 17, 'description' => 'Golongan IV/e'],
        ];

        foreach ($ranks as $rank) {
            EmployeeRank::query()->updateOrCreate(
                ['code' => $rank['code']],
                [
                    'name' => $rank['name'],
                    'order' => $rank['order'],
                    'description' => $rank['description'],
                ]
            );
        }
    }
}

<?php

namespace Database\Seeders;

use App\Models\EmployeeType;
use Illuminate\Database\Seeder;

class EmployeeTypeSeeder extends Seeder
{
    /**
     * The faculty's employee types, by name, with their descriptions.
     *
     * @var array<string, string>
     */
    public const TYPES = [
        'Dosen' => 'Tenaga pendidik',
        'Tenaga Kependidikan' => 'Tenaga administrasi dan pendukung akademik',
        'Pegawai Lainnya' => 'Pegawai selain dosen dan tenaga kependidikan',
    ];

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        foreach (self::TYPES as $name => $description) {
            EmployeeType::query()->updateOrCreate(['name' => $name], ['description' => $description]);
        }
    }
}

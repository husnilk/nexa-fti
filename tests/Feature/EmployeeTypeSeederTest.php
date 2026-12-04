<?php

use App\Models\EmployeeType;
use App\Models\EmploymentContract;
use App\Models\EmploymentType;
use Database\Seeders\EmployeeTypeSeeder;
use Database\Seeders\EmploymentContractSeeder;
use Database\Seeders\EmploymentTypeSeeder;
use Database\Seeders\FtiEmployeeSeeder;

test('only the faculty employee types are seeded', function () {
    $this->seed([EmployeeTypeSeeder::class, EmploymentContractSeeder::class, EmploymentTypeSeeder::class, FtiEmployeeSeeder::class]);

    expect(EmployeeType::orderBy('name')->pluck('name')->all())
        ->toBe(['Dosen', 'Pegawai Lainnya', 'Tenaga Kependidikan'])
        ->and(EmploymentType::query()->whereDoesntHave('employeeType')->exists())->toBeFalse();
});

test('seeding the employee types twice does not duplicate them', function () {
    $this->seed(EmployeeTypeSeeder::class);
    $this->seed(EmployeeTypeSeeder::class);

    expect(EmployeeType::count())->toBe(3);
});

test('only the real employment contracts are seeded', function () {
    $this->seed([EmploymentContractSeeder::class, EmployeeTypeSeeder::class, EmploymentTypeSeeder::class, FtiEmployeeSeeder::class]);
    $this->seed(EmploymentContractSeeder::class);

    expect(EmploymentContract::orderBy('id')->pluck('name')->all())->toBe(['PNS', 'CPNS', 'PT', 'CPT', 'PTT', 'PHL'])
        ->and(EmploymentType::count())->toBe(18);
});

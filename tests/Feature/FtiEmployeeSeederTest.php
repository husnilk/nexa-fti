<?php

use App\Models\Employee;
use App\Models\EmployeeEducationHistory;
use App\Models\EmployeeFunctionalHistory;
use App\Models\EmployeeRankHistory;
use App\Models\Lecturer;
use App\Models\Staff;
use App\Models\User;
use Database\Seeders\FtiEmployeeSeeder;
use Illuminate\Database\Eloquent\Model;

test('the seeder creates a user and employee for every lecturer and staff member', function () {
    $this->seed(FtiEmployeeSeeder::class);

    expect(Employee::count())->toBe(63)
        ->and(User::count())->toBe(63)
        ->and(Lecturer::count())->toBe(42)
        ->and(Staff::count())->toBe(21);
});

test('the seeder records the rank, functional position and education of a lecturer', function () {
    $this->seed(FtiEmployeeSeeder::class);

    $employee = Employee::where('emp_number', '196404091995121001')->firstOrFail();
    $rankHistory = EmployeeRankHistory::where('employee_id', $employee->id)->sole();
    $functionalHistory = EmployeeFunctionalHistory::where('employee_id', $employee->id)->sole();

    expect($employee->user->hasRole('user'))->toBeTrue()
        ->and($employee->organization->code)->toBe('FTI-SI')
        ->and($employee->employmentType->employmentContract->name)->toBe('PNS')
        ->and($employee->lecturer->functionalPosition->name)->toBe('Guru Besar')
        ->and($rankHistory->rank->code)->toBe('IV/e')
        ->and($rankHistory->start_date->toDateString())->toBe('2024-04-01')
        ->and($functionalHistory->functionalPosition->code)->toBe('GB')
        ->and($functionalHistory->start_date->toDateString())->toBe('2009-12-01')
        ->and($employee->educationHistories->pluck('degree')->all())->toBe(['S3', 'S2', 'S1']);
});

test('the seeder skips rank and functional history for staff who have none', function () {
    $this->seed(FtiEmployeeSeeder::class);

    $employee = Employee::where('id_card_number', '1371080510860004')->firstOrFail();

    expect($employee->emp_number)->toBe('1371080510860004')
        ->and($employee->staff)->not->toBeNull()
        ->and(EmployeeRankHistory::where('employee_id', $employee->id)->exists())->toBeFalse()
        ->and(EmployeeFunctionalHistory::where('employee_id', $employee->id)->exists())->toBeFalse()
        ->and($employee->educationHistories->sole()->degree)->toBe('SLTA');
});

test('the seeder can be rerun without duplicating records', function () {
    $this->seed(FtiEmployeeSeeder::class);
    Model::withoutEvents(fn () => $this->seed(FtiEmployeeSeeder::class));

    expect(Employee::count())->toBe(63)
        ->and(EmployeeRankHistory::count())->toBe(51)
        ->and(EmployeeFunctionalHistory::count())->toBe(39)
        ->and(EmployeeEducationHistory::count())->toBe(110);
});

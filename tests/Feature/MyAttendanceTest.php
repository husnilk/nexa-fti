<?php

use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\Holiday;
use App\Models\Permission;
use App\Models\User;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
    Permission::findOrCreate('personal.view', 'web');
    Permission::findOrCreate('personal.manage', 'web');

    $this->user = User::factory()->create();
    $this->user->givePermissionTo('personal.view');
    $this->employee = Employee::factory()->create(['id' => $this->user->id]);
});

test('my attendance needs personal.view or personal.manage and an employee profile', function () {
    $this->get(route('my-attendances.index'))->assertRedirect(route('login'));

    $outsider = User::factory()->create();
    Employee::factory()->create(['id' => $outsider->id]);
    actingAs($outsider)->get(route('my-attendances.index'))->assertForbidden();

    $manager = User::factory()->create();
    $manager->givePermissionTo('personal.manage');
    Employee::factory()->create(['id' => $manager->id]);
    actingAs($manager)->get(route('my-attendances.index'))->assertOk();

    $withoutProfile = User::factory()->create();
    $withoutProfile->givePermissionTo('personal.view');
    actingAs($withoutProfile)->get(route('my-attendances.index'))->assertForbidden();
});

test('shows only the employee\'s own attendance in the chosen month, with its holidays', function () {
    $mine = EmployeeAttendance::factory()->create(['employee_id' => $this->employee->id, 'date' => '2026-11-03', 'status' => 'present']);
    EmployeeAttendance::factory()->create(['employee_id' => $this->employee->id, 'date' => '2026-10-31']);
    EmployeeAttendance::factory()->create(['employee_id' => Employee::factory()->create()->id, 'date' => '2026-11-03']);
    Holiday::factory()->create(['date' => '2026-11-10', 'name' => 'Hari Pahlawan']);
    Holiday::factory()->create(['date' => '2026-12-25', 'name' => 'Natal']);

    actingAs($this->user)
        ->get(route('my-attendances.index', ['month' => '2026-11']))
        ->assertInertia(fn ($page) => $page
            ->component('my-attendances/index')
            ->where('filters.month', '2026-11')
            ->where('employee.id', $this->employee->id)
            ->has('attendances', 1)
            ->where('attendances.0.id', $mine->id)
            ->has('holidays', 1)
            ->where('holidays.0.name', 'Hari Pahlawan'));
});

test('falls back to the current month for an invalid month', function () {
    $this->travelTo('2026-12-03');

    actingAs($this->user)
        ->get(route('my-attendances.index', ['month' => '2026-13']))
        ->assertInertia(fn ($page) => $page->where('filters.month', '2026-12'));
});

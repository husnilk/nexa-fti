<?php

use App\Models\Employee;
use App\Models\EmployeeEducationHistory;
use App\Models\Permission;
use App\Models\Research;
use App\Models\ResearchMember;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
    Permission::findOrCreate('personal.view', 'web');
});

test('shows the employee their own profile with every history and activity', function () {
    $employee = Employee::factory()->create();
    $other = Employee::factory()->create();
    EmployeeEducationHistory::create(['employee_id' => $employee->id, 'degree' => 'S2', 'institution' => 'ITB']);
    EmployeeEducationHistory::create(['employee_id' => $other->id, 'degree' => 'S3', 'institution' => 'UI']);
    $research = Research::factory()->create();
    ResearchMember::factory()->create(['research_id' => $research->id, 'user_id' => $employee->id, 'role' => 'Ketua']);
    ResearchMember::factory()->create(['user_id' => $other->id]);
    $user = User::find($employee->id);
    $user->givePermissionTo('personal.view');

    actingAs($user)
        ->get(route('my-profile'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('my-profile')
            ->where('profile.employee.id', $employee->id)
            ->has('profile.employee.education_histories', 1)
            ->where('profile.employee.education_histories.0.institution', 'ITB')
            ->has('profile.employee.rank_histories')
            ->has('profile.employee.family_members')
            ->has('profile.activities.research', 1)
            ->where('profile.activities.research.0.id', $research->id)
            ->has('profile.activities.publications')
            ->has('profile.activities.trainings'));
});

test('shows no profile to a user who is not an employee', function () {
    $user = User::factory()->create();
    $user->givePermissionTo('personal.view');

    actingAs($user)
        ->get(route('my-profile'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('profile', null));
});

test('forbids users without the personal.view permission', function () {
    actingAs(User::factory()->create())
        ->get(route('my-profile'))
        ->assertForbidden();
});

test('no longer sends the profile to the dashboard', function () {
    $employee = Employee::factory()->create();
    $user = User::find($employee->id);
    $user->givePermissionTo(Permission::findOrCreate('dashboard.view', 'web'));

    actingAs($user)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page->missing('myProfile'));
});

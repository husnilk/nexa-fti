<?php

use App\Models\Permission;
use App\Models\Role;
use Database\Seeders\RolePermissionsSeeder;
use Illuminate\Database\Eloquent\Model;

test('the seeder creates the permissions the self-service menu is gated on', function () {
    $this->seed(RolePermissionsSeeder::class);

    foreach (['personal.manage', 'leave.approval', 'overtime.approval'] as $name) {
        $permission = Permission::where('name', $name)->first();

        expect($permission)->not->toBeNull()
            ->and($permission->description)->not->toBeEmpty();
    }
});

test('the seeder lets every employee use self-service through the user role', function () {
    $this->seed(RolePermissionsSeeder::class);

    $userRole = Role::findByName('user', 'web');

    expect($userRole->hasPermissionTo('personal.manage'))->toBeTrue()
        ->and($userRole->hasPermissionTo('leave.approval'))->toBeTrue()
        ->and($userRole->hasPermissionTo('overtime.approval'))->toBeFalse();
});

test('the seeder works when run from the database seeder without model events', function () {
    Model::withoutEvents(fn () => $this->seed(RolePermissionsSeeder::class));

    expect(Role::findByName('user', 'web')->hasPermissionTo('personal.view'))->toBeTrue();
});

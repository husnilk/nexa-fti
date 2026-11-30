<?php

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

function userWithRoleManagementAbilities(array $abilities): User
{
    $user = User::factory()->create();

    collect($abilities)
        ->map(fn (string $ability): Permission => Permission::findOrCreate($ability, 'web'))
        ->each(fn (Permission $permission) => $user->givePermissionTo($permission));

    return $user;
}

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
});

test('authorized users can list roles', function () {
    $permission1 = Permission::findOrCreate('posts.create', 'web');
    $permission2 = Permission::findOrCreate('posts.edit', 'web');

    $role1 = Role::findOrCreate('editor', 'web');
    $role1->givePermissionTo($permission1);

    $role2 = Role::findOrCreate('publisher', 'web');
    $role2->givePermissionTo($permission2);

    $user = userWithRoleManagementAbilities(['account.view']);

    $this->actingAs($user)
        ->get(route('roles.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('roles/index')
            ->has('roles', 2)
            ->where('roles.0.name', 'editor')
            ->where('roles.1.name', 'publisher')
            ->where('permissions', fn ($permissions) => collect($permissions)->pluck('name')
                ->intersect(['account.view', 'posts.create', 'posts.edit'])->values()->all()
                === ['account.view', 'posts.create', 'posts.edit'])
        );
});

test('users without view permission cannot list roles', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('roles.index'))
        ->assertForbidden();
});

test('authorized users can create roles', function () {
    $permission = Permission::findOrCreate('reports.view', 'web');
    $user = userWithRoleManagementAbilities(['account.manage']);

    $response = $this->actingAs($user)
        ->post(route('roles.store'), [
            'name' => 'reporter',
            'permissions' => [$permission->uuid],
        ]);

    $this->assertDatabaseHas('roles', [
        'name' => 'reporter',
    ]);

    $role = Role::findByName('reporter', 'web');
    $response->assertRedirect(route('roles.show', $role));
    $this->assertTrue($role->hasPermissionTo('reports.view'));
});

test('role names must be unique', function () {
    Role::findOrCreate('reporter', 'web');
    $user = userWithRoleManagementAbilities(['account.manage']);

    $this->actingAs($user)
        ->from(route('roles.index'))
        ->post(route('roles.store'), [
            'name' => 'reporter',
        ])
        ->assertSessionHasErrors('name')
        ->assertRedirect(route('roles.index'));
});

test('authorized users can update roles', function () {
    $permission1 = Permission::findOrCreate('reports.view', 'web');
    $permission2 = Permission::findOrCreate('reports.export', 'web');
    $role = Role::findOrCreate('reporter', 'web');
    $role->givePermissionTo($permission1);

    $user = userWithRoleManagementAbilities(['account.manage']);

    $this->actingAs($user)
        ->patch(route('roles.update', $role), [
            'name' => 'data-analyst',
            'permissions' => [$permission2->uuid],
        ])
        ->assertRedirect(route('roles.show', $role));

    $this->assertDatabaseHas('roles', [
        'uuid' => $role->uuid,
        'name' => 'data-analyst',
    ]);

    $role->refresh();
    $this->assertFalse($role->hasPermissionTo('reports.view'));
    $this->assertTrue($role->hasPermissionTo('reports.export'));
});

test('authorized users can delete roles', function () {
    $role = Role::findOrCreate('reporter', 'web');
    $user = userWithRoleManagementAbilities(['account.manage']);

    $this->actingAs($user)
        ->delete(route('roles.destroy', $role))
        ->assertRedirect(route('roles.index'));

    $this->assertDatabaseMissing('roles', [
        'uuid' => $role->uuid,
    ]);
});

test('write actions require their matching role permission', function () {
    $role = Role::findOrCreate('reporter', 'web');
    $user = User::factory()->create();
    $payload = [
        'name' => 'data-analyst',
    ];

    $this->actingAs($user)
        ->post(route('roles.store'), $payload)
        ->assertForbidden();

    $this->actingAs($user)
        ->patch(route('roles.update', $role), $payload)
        ->assertForbidden();

    $this->actingAs($user)
        ->delete(route('roles.destroy', $role))
        ->assertForbidden();
});

test('super admins can manage roles through the gate bypass', function () {
    $user = User::factory()->create();
    $user->assignRole(Role::findOrCreate('super-admin', 'web'));

    $this->actingAs($user)
        ->post(route('roles.store'), ['name' => 'auditor'])
        ->assertRedirect();

    $this->assertDatabaseHas('roles', ['name' => 'auditor']);
});

test('built-in roles cannot be deleted', function (string $name) {
    $role = Role::findOrCreate($name, 'web');
    $user = userWithRoleManagementAbilities(['account.manage']);

    $this->actingAs($user)
        ->from(route('roles.index'))
        ->delete(route('roles.destroy', $role))
        ->assertRedirect(route('roles.index'))
        ->assertSessionHasErrors('role');

    $this->assertDatabaseHas('roles', ['uuid' => $role->uuid]);
})->with(Role::PROTECTED);

test('built-in roles keep their name but their permissions can change', function () {
    $role = Role::findOrCreate('administrator', 'web');
    $permission = Permission::findOrCreate('reports.view', 'web');
    $user = userWithRoleManagementAbilities(['account.manage']);

    $this->actingAs($user)
        ->from(route('roles.edit', $role))
        ->patch(route('roles.update', $role), ['name' => 'admins', 'permissions' => []])
        ->assertSessionHasErrors('name');

    $this->actingAs($user)
        ->patch(route('roles.update', $role), ['name' => 'administrator', 'permissions' => [$permission->uuid]])
        ->assertRedirect(route('roles.show', $role));

    expect($role->fresh()->name)->toBe('administrator');
    expect($role->fresh()->hasPermissionTo('reports.view'))->toBeTrue();
});

test('the role list marks built-in roles', function () {
    Role::findOrCreate('administrator', 'web');
    Role::findOrCreate('reporter', 'web');
    $user = userWithRoleManagementAbilities(['account.view']);

    $this->actingAs($user)
        ->get(route('roles.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('roles.0.name', 'administrator')
            ->where('roles.0.is_protected', true)
            ->where('roles.1.name', 'reporter')
            ->where('roles.1.is_protected', false)
        );
});

test('role detail lists the users holding the role', function () {
    $role = Role::findOrCreate('reviewer', 'web');
    $role->givePermissionTo(Permission::findOrCreate('reports.view', 'web'));
    $holder = User::factory()->create(['name' => 'Ani Reviewer']);
    $holder->assignRole($role);
    User::factory()->create(['name' => 'Someone Else']);

    $this->actingAs(userWithRoleManagementAbilities(['account.view']))
        ->get(route('roles.show', $role))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('roles/show')
            ->where('role.name', 'reviewer')
            ->where('role.permissions.0.name', 'reports.view')
            ->has('users', 1)
            ->where('users.0.name', 'Ani Reviewer')
        );
});

test('role list includes how many users hold each role', function () {
    $role = Role::findOrCreate('reviewer', 'web');
    User::factory()->count(2)->create()->each->assignRole($role);

    $this->actingAs(userWithRoleManagementAbilities(['account.view']))
        ->get(route('roles.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('roles.0.name', 'reviewer')
            ->where('roles.0.users_count', 2)
        );
});

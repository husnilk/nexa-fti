<?php

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    $this->userView = Permission::findOrCreate('account.view');
    $this->userCreate = Permission::findOrCreate('account.manage');
    $this->userUpdate = Permission::findOrCreate('account.manage');
    $this->userDelete = Permission::findOrCreate('account.manage');

    $this->admin = User::factory()->create();
    $this->admin->givePermissionTo([$this->userView, $this->userCreate, $this->userUpdate, $this->userDelete]);
});

test('authorized user can view user list', function () {
    actingAs($this->admin)
        ->get(route('users.index'))
        ->assertOk();
});

test('unauthorized user cannot view user list', function () {
    $user = User::factory()->create();

    actingAs($user)
        ->get(route('users.index'))
        ->assertForbidden();
});

test('authorized user can create user', function () {
    Role::create(['name' => 'editor', 'guard_name' => 'web']);

    actingAs($this->admin)
        ->from(route('users.index'))
        ->post(route('users.store'), [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'is_active' => true,
            'roles' => ['editor'],
        ])
        ->assertRedirect(route('users.index'));

    $user = User::where('email', 'john@example.com')->first();

    expect($user)->not->toBeNull()
        ->and($user->name)->toBe('John Doe')
        ->and($user->hasRole('editor'))->toBeTrue();
});

test('creating a user requires a password', function () {
    actingAs($this->admin)
        ->post(route('users.store'), [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'is_active' => true,
        ])
        ->assertSessionHasErrors('password');

    $this->assertDatabaseMissing('users', ['email' => 'john@example.com']);
});

test('authorized user can update user', function () {
    $user = User::factory()->create();
    $role1 = Role::create(['name' => 'viewer', 'guard_name' => 'web']);

    actingAs($this->admin)
        ->patchJson(route('users.update', $user), [
            'name' => 'Jane Doe',
            'email' => 'jane@example.com',
            'is_active' => false,
            'roles' => ['viewer'],
        ])
        ->assertRedirect(route('users.index'));

    $this->assertDatabaseHas('users', [
        'id' => $user->id,
        'name' => 'Jane Doe',
        'is_active' => 0,
    ]);

    $user->refresh();
    $this->assertTrue($user->hasRole('viewer'));
});

test('authorized user can toggle user status', function () {
    $user = User::factory()->create(['is_active' => true]);

    actingAs($this->admin)
        ->patch(route('users.toggle-status', $user))
        ->assertRedirect();

    $this->assertDatabaseHas('users', [
        'id' => $user->id,
        'is_active' => 0,
    ]);
});

test('authorized user can delete user', function () {
    $user = User::factory()->create();

    actingAs($this->admin)
        ->delete(route('users.destroy', $user))
        ->assertRedirect(route('users.index'));

    $this->assertDatabaseMissing('users', [
        'id' => $user->id,
    ]);
});

test('inactive user cannot login', function () {
    $user = User::factory()->create([
        'email' => 'inactive@example.com',
        'password' => Hash::make('password123'),
        'is_active' => false,
    ]);

    $this->post(route('login'), [
        'email' => $user->email,
        'password' => 'password123',
    ])->assertSessionHasErrors(['email']);
});

test('authorized user can search users', function () {
    User::factory()->create(['name' => 'Searchable User', 'email' => 'search@example.com']);
    User::factory()->create(['name' => 'Other User', 'email' => 'other@example.com']);

    actingAs($this->admin)
        ->get(route('users.index', ['search' => 'Searchable']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('users.data', 1)
            ->where('users.data.0.name', 'Searchable User')
            ->where('counts.total', 1)
        );
});

test('user list is paginated with 25 users per page by default', function () {
    User::factory()->count(30)->create();

    actingAs($this->admin)
        ->get(route('users.index'))
        ->assertInertia(fn ($page) => $page
            ->has('users.data', 25)
            ->where('users.total', 31)
            ->where('filters.per_page', 25)
            ->where('perPageOptions', [10, 25, 50, 100])
            ->where('counts.total', 31)
        );
});

test('user list page size can be chosen from the allowed options', function (mixed $perPage, int $expected) {
    User::factory()->count(30)->create();

    actingAs($this->admin)
        ->get(route('users.index', ['per_page' => $perPage]))
        ->assertInertia(fn ($page) => $page
            ->has('users.data', min($expected, 31))
            ->where('filters.per_page', $expected)
        );
})->with([
    'ten' => [10, 10],
    'fifty' => [50, 50],
    'not an option' => [7, 25],
    'too large' => [5000, 25],
]);

test('user list filters by status on the server and keeps the counts', function () {
    User::factory()->count(2)->create(['is_active' => false]);
    User::factory()->create(['is_active' => true]);

    actingAs($this->admin)
        ->get(route('users.index', ['status' => 'inactive']))
        ->assertInertia(fn ($page) => $page
            ->has('users.data', 2)
            ->where('users.data.0.is_active', false)
            ->where('filters.status', 'inactive')
            ->where('counts.total', 4)
            ->where('counts.active', 2)
        );
});

test('user list sends only the fields the table shows', function () {
    $role = Role::findOrCreate('user', 'web');
    $this->admin->assignRole($role);

    actingAs($this->admin)
        ->get(route('users.index'))
        ->assertInertia(fn ($page) => $page
            ->has('users.data.0', fn ($user) => $user
                ->hasAll(['id', 'name', 'email', 'is_active', 'created_at'])
                ->has('roles', 1, fn ($userRole) => $userRole
                    ->where('id', $role->uuid)
                    ->where('name', 'user')
                )
            )
            ->where('counts.with_roles', 1)
            ->where('roles.0', ['id' => $role->uuid, 'name' => 'user'])
        );

    actingAs($this->admin)
        ->get(route('users.show', $this->admin))
        ->assertInertia(fn ($page) => $page
            ->where('user.roles.0', ['id' => $role->uuid, 'name' => 'user'])
            ->where('roles.0', ['id' => $role->uuid, 'name' => 'user'])
        );
});

test('user detail includes the role options for editing', function () {
    $target = User::factory()->create();

    actingAs($this->admin)
        ->get(route('users.show', $target))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('users/show')
            ->where('user.id', $target->id)
            ->has('roles')
        );
});

test('updating a user from the detail page returns to it', function () {
    $target = User::factory()->create(['name' => 'Old Name']);

    actingAs($this->admin)
        ->from(route('users.show', $target))
        ->patch(route('users.update', $target), [
            'name' => 'New Name',
            'email' => $target->email,
            'is_active' => true,
            'roles' => [],
        ])
        ->assertRedirect(route('users.show', $target));

    expect($target->refresh()->name)->toBe('New Name');
});

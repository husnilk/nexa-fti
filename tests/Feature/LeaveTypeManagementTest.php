<?php

use App\Models\Employee;
use App\Models\LeaveBalance;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    Permission::findOrCreate('leave.view', 'web');
    Permission::findOrCreate('leave.manage', 'web');

    $this->viewer = User::factory()->create();
    $this->viewer->givePermissionTo('leave.view');

    $this->manager = User::factory()->create();
    $this->manager->givePermissionTo(['leave.view', 'leave.manage']);
});

test('the leave types list shows how many requests and balances use each type', function () {
    $sick = LeaveType::factory()->create(['name' => 'Sick Leave']);
    LeaveType::factory()->create(['name' => 'Annual Leave']);
    LeaveRequest::factory()->count(2)->create(['leave_type_id' => $sick->id]);
    LeaveBalance::factory()->create(['leave_type_id' => $sick->id]);

    actingAs($this->viewer)
        ->get(route('leave-types.index'))
        ->assertInertia(fn ($page) => $page
            ->component('leave-types/index')
            ->has('leaveTypes', 2)
            ->where('leaveTypes.0.name', 'Annual Leave')
            ->where('leaveTypes.0.leave_requests_count', 0)
            ->where('leaveTypes.1.leave_requests_count', 2)
            ->where('leaveTypes.1.leave_balances_count', 1));
});

test('a manager can add a leave type', function () {
    actingAs($this->manager)
        ->from(route('leave-types.index'))
        ->post(route('leave-types.store'), [
            'code' => 'CT',
            'name' => 'Annual Leave',
            'default_quota' => 12,
            'requires_attachment' => true,
        ])
        ->assertRedirect(route('leave-types.index'))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('leave_types', [
        'code' => 'CT',
        'name' => 'Annual Leave',
        'default_quota' => 12,
        'requires_attachment' => true,
        'description' => null,
    ]);
});

test('a leave type code must be unique, ignoring the type being edited', function () {
    LeaveType::factory()->create(['code' => 'CS']);
    $annual = LeaveType::factory()->create(['code' => 'CT', 'requires_attachment' => true]);

    actingAs($this->manager)
        ->from(route('leave-types.index'))
        ->post(route('leave-types.store'), ['code' => 'CS', 'name' => 'Duplicate', 'default_quota' => 1])
        ->assertSessionHasErrors('code');

    actingAs($this->manager)
        ->from(route('leave-types.index'))
        ->put(route('leave-types.update', $annual), [
            'code' => 'CT',
            'name' => 'Annual Leave (renamed)',
            'default_quota' => 14,
            'requires_attachment' => false,
        ])
        ->assertRedirect(route('leave-types.index'))
        ->assertSessionHasNoErrors();

    expect($annual->refresh())
        ->name->toBe('Annual Leave (renamed)')
        ->default_quota->toBe(14)
        ->requires_attachment->toBeFalse();
});

test('a leave type in use cannot be deleted, so its requests are kept', function () {
    $sick = LeaveType::factory()->create();
    LeaveRequest::factory()->create(['leave_type_id' => $sick->id, 'employee_id' => Employee::factory()]);

    actingAs($this->manager)
        ->delete(route('leave-types.destroy', $sick))
        ->assertRedirect(route('leave-types.index'));

    $this->assertModelExists($sick);
    expect(LeaveRequest::count())->toBe(1);
});

test('an unused leave type can be deleted', function () {
    $unused = LeaveType::factory()->create();

    actingAs($this->manager)
        ->delete(route('leave-types.destroy', $unused))
        ->assertRedirect(route('leave-types.index'));

    $this->assertModelMissing($unused);
});

test('viewers cannot add, change or delete leave types', function () {
    $type = LeaveType::factory()->create();

    actingAs($this->viewer)
        ->post(route('leave-types.store'), ['code' => 'X', 'name' => 'X', 'default_quota' => 1])
        ->assertForbidden();
    actingAs($this->viewer)
        ->put(route('leave-types.update', $type), ['code' => 'X', 'name' => 'X', 'default_quota' => 1])
        ->assertForbidden();
    actingAs($this->viewer)
        ->delete(route('leave-types.destroy', $type))
        ->assertForbidden();

    $this->assertModelExists($type);
});

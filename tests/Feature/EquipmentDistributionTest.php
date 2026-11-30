<?php

use App\Models\Building;
use App\Models\Employee;
use App\Models\Equipment;
use App\Models\EquipmentCategory;
use App\Models\EquipmentDistribution;
use App\Models\EquipmentModel;
use App\Models\Permission;
use App\Models\Room;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

use function Pest\Laravel\actingAs;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    Permission::findOrCreate('equipment.view', 'web');
    Permission::findOrCreate('equipment.manage', 'web');

    $this->adminEmployee = Employee::factory()->create();
    $this->admin = $this->adminEmployee->user;
    $this->admin->givePermissionTo(['equipment.view', 'equipment.manage']);

    $this->employee = Employee::factory()->create();
    $this->user = $this->employee->user;
    $this->user->givePermissionTo('equipment.view');

    $this->category = EquipmentCategory::factory()->create();
    $this->model = EquipmentModel::factory()->create(['equipment_category_id' => $this->category->id]);
    $this->equipment = Equipment::create([
        'equipment_model_id' => $this->model->id,
        'equipment_number' => 'EQ-001',
        'status' => 'available',
        'condition' => 'excellent',
    ]);

    $this->building = Building::factory()->create();
    $this->room = Room::factory()->create([
        'building_id' => $this->building->id,
        'responsible_employee_id' => $this->employee->id,
    ]);
});

test('admin can distribute equipment to employee', function () {
    $data = [
        'equipment_id' => $this->equipment->id,
        'employee_id' => $this->employee->id,
        'assigned_date' => now()->toDateString(),
        'status' => 'pending',
    ];

    actingAs($this->admin)
        ->from(route('equipment-distributions.index'))
        ->postJson(route('equipment-distributions.store'), $data)
        ->assertRedirect(route('equipment-distributions.index'));

    $this->assertDatabaseHas('equipment_distributions', [
        'equipment_id' => $this->equipment->id,
        'employee_id' => $this->employee->id,
        'status' => 'pending',
    ]);
});

test('admin can distribute equipment to room', function () {
    $data = [
        'equipment_id' => $this->equipment->id,
        'room_id' => $this->room->id,
        'assigned_date' => now()->toDateString(),
        'status' => 'pending',
    ];

    actingAs($this->admin)
        ->from(route('equipment-distributions.index'))
        ->postJson(route('equipment-distributions.store'), $data)
        ->assertRedirect(route('equipment-distributions.index'));

    $this->assertDatabaseHas('equipment_distributions', [
        'equipment_id' => $this->equipment->id,
        'room_id' => $this->room->id,
        'status' => 'pending',
    ]);
});

test('cannot distribute to both room and employee', function () {
    $data = [
        'equipment_id' => $this->equipment->id,
        'employee_id' => $this->employee->id,
        'room_id' => $this->room->id,
        'assigned_date' => now()->toDateString(),
        'status' => 'pending',
    ];

    actingAs($this->admin)
        ->postJson(route('equipment-distributions.store'), $data)
        ->assertSessionHasErrors(['employee_id', 'room_id']);
});

test('recipient can accept distribution', function () {
    $distribution = EquipmentDistribution::create([
        'equipment_id' => $this->equipment->id,
        'employee_id' => $this->user->id,
        'assigned_date' => now(),
        'status' => 'pending',
    ]);

    actingAs($this->user)
        ->postJson(route('equipment-distributions.accept', $distribution))
        ->assertRedirect();

    expect($distribution->refresh()->status)->toBe('accepted');
    expect($this->equipment->refresh()->status)->toBe('in_use');
});

test('room responsible can accept distribution to room', function () {
    $distribution = EquipmentDistribution::create([
        'equipment_id' => $this->equipment->id,
        'room_id' => $this->room->id,
        'assigned_date' => now(),
        'status' => 'pending',
    ]);

    actingAs($this->user)
        ->postJson(route('equipment-distributions.accept', $distribution))
        ->assertRedirect();

    expect($distribution->refresh()->status)->toBe('accepted');
});

test('unauthorized user cannot accept distribution', function () {
    $otherUser = User::factory()->create();
    $otherUser->givePermissionTo('equipment.view'); // Allow them to enter the module

    $distribution = EquipmentDistribution::create([
        'equipment_id' => $this->equipment->id,
        'employee_id' => $this->user->id,
        'assigned_date' => now(),
        'status' => 'pending',
    ]);

    actingAs($otherUser)
        ->postJson(route('equipment-distributions.accept', $distribution))
        ->assertRedirect(); // Should redirect back with error flash

    expect($distribution->refresh()->status)->toBe('pending');
});

/**
 * An employee's user who holds only equipment.view. The employee factory makes
 * its users super-admins, which would let them manage everything.
 */
function equipmentRecipient(): User
{
    $user = Employee::factory()->create()->user;
    $user->syncRoles([]);
    $user->givePermissionTo('equipment.view');

    return $user;
}

test('a new distribution always starts pending', function () {
    actingAs($this->admin)
        ->post(route('equipment-distributions.store'), [
            'equipment_id' => $this->equipment->id,
            'employee_id' => $this->employee->id,
            'assigned_date' => '2026-11-30',
            'status' => 'accepted',
        ])
        ->assertSessionHasNoErrors();

    expect(EquipmentDistribution::sole()->status)->toBe('pending')
        ->and($this->equipment->refresh()->status)->toBe('available');
});

test('equipment that is unavailable or already distributed cannot be distributed', function () {
    $inUse = Equipment::factory()->create(['status' => 'in_use']);

    actingAs($this->admin)
        ->post(route('equipment-distributions.store'), [
            'equipment_id' => $inUse->id,
            'employee_id' => $this->employee->id,
            'assigned_date' => '2026-11-30',
        ])
        ->assertSessionHasErrors('equipment_id');

    EquipmentDistribution::create([
        'equipment_id' => $this->equipment->id,
        'employee_id' => $this->employee->id,
        'assigned_date' => '2026-11-30',
        'status' => 'pending',
    ]);

    actingAs($this->admin)
        ->post(route('equipment-distributions.store'), [
            'equipment_id' => $this->equipment->id,
            'room_id' => $this->room->id,
            'assigned_date' => '2026-11-30',
        ])
        ->assertSessionHasErrors('equipment_id');

    expect(EquipmentDistribution::count())->toBe(1);
});

test('managers see every distribution, filtered and counted', function () {
    $other = Equipment::factory()->create(['equipment_number' => 'EQ-777', 'status' => 'in_use']);

    EquipmentDistribution::create(['equipment_id' => $this->equipment->id, 'employee_id' => $this->employee->id, 'assigned_date' => '2026-11-01', 'status' => 'pending']);
    EquipmentDistribution::create(['equipment_id' => $other->id, 'room_id' => $this->room->id, 'assigned_date' => '2026-11-02', 'status' => 'accepted']);
    EquipmentDistribution::create(['equipment_id' => $other->id, 'employee_id' => $this->employee->id, 'assigned_date' => '2026-10-01', 'status' => 'returned']);

    actingAs($this->admin)
        ->get(route('equipment-distributions.index', ['status' => 'accepted', 'search' => 'EQ-777']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/distributions/index')
            ->has('distributions.data', 1)
            ->where('distributions.data.0.room.id', $this->room->id)
            ->where('distributions.data.0.can.return', true)
            ->where('summary.pending', 1)
            ->where('summary.accepted', 1)
            ->where('summary.returned', 1)
            ->where('summary.rejected', 0)
            ->where('canManage', true)
            ->has('options.equipment'));
});

test('recipients see only the distributions they receive', function () {
    $recipient = equipmentRecipient();
    $mine = EquipmentDistribution::create(['equipment_id' => $this->equipment->id, 'employee_id' => $recipient->id, 'assigned_date' => '2026-11-01', 'status' => 'pending']);
    $theirs = EquipmentDistribution::create(['equipment_id' => Equipment::factory()->create()->id, 'employee_id' => $this->employee->id, 'assigned_date' => '2026-11-01', 'status' => 'pending']);

    actingAs($recipient)
        ->get(route('equipment-distributions.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('distributions.data', 1)
            ->where('distributions.data.0.id', $mine->id)
            ->where('distributions.data.0.can.respond', true)
            ->where('distributions.data.0.can.edit', false)
            ->where('summary.pending', 1)
            ->where('canManage', false)
            ->where('options', null));

    actingAs($recipient)->get(route('equipment-distributions.show', $mine))->assertSuccessful();
    actingAs($recipient)->get(route('equipment-distributions.show', $theirs))->assertForbidden();

    actingAs($recipient)
        ->post(route('equipment-distributions.store'), [
            'equipment_id' => $this->equipment->id,
            'employee_id' => $recipient->id,
            'assigned_date' => '2026-11-30',
        ])
        ->assertForbidden();
});

test('rejecting a distribution needs a reason', function () {
    $recipient = equipmentRecipient();
    $distribution = EquipmentDistribution::create(['equipment_id' => $this->equipment->id, 'employee_id' => $recipient->id, 'assigned_date' => '2026-11-01', 'status' => 'pending']);

    actingAs($recipient)
        ->post(route('equipment-distributions.reject', $distribution), ['notes' => ''])
        ->assertSessionHasErrors('notes');

    actingAs($recipient)
        ->post(route('equipment-distributions.reject', $distribution), ['notes' => 'Wrong unit'])
        ->assertSessionHasNoErrors();

    expect($distribution->refresh())
        ->status->toBe('rejected')
        ->notes->toBe('Wrong unit')
        ->and($this->equipment->refresh()->status)->toBe('available');
});

test('equipment that went elsewhere can no longer be accepted', function () {
    $recipient = equipmentRecipient();
    $distribution = EquipmentDistribution::create(['equipment_id' => $this->equipment->id, 'employee_id' => $recipient->id, 'assigned_date' => '2026-11-01', 'status' => 'pending']);
    $this->equipment->update(['status' => 'maintenance']);

    actingAs($recipient)
        ->post(route('equipment-distributions.accept', $distribution))
        ->assertRedirect();

    expect($distribution->refresh()->status)->toBe('pending')
        ->and($this->equipment->refresh()->status)->toBe('maintenance');
});

test('returning accepted equipment frees it, for the recipient or a manager', function (string $actor) {
    $recipient = equipmentRecipient();
    $this->equipment->update(['status' => 'in_use']);
    $distribution = EquipmentDistribution::create(['equipment_id' => $this->equipment->id, 'employee_id' => $recipient->id, 'assigned_date' => '2026-11-01', 'status' => 'accepted']);

    actingAs($actor === 'recipient' ? $recipient : $this->admin)
        ->post(route('equipment-distributions.return', $distribution))
        ->assertRedirect();

    expect($distribution->refresh())
        ->status->toBe('returned')
        ->returned_date->not->toBeNull()
        ->and($this->equipment->refresh()->status)->toBe('available');
})->with(['recipient', 'manager']);

test('someone who is neither recipient nor manager cannot return equipment', function () {
    $this->equipment->update(['status' => 'in_use']);
    $distribution = EquipmentDistribution::create(['equipment_id' => $this->equipment->id, 'employee_id' => $this->employee->id, 'assigned_date' => '2026-11-01', 'status' => 'accepted']);

    actingAs(equipmentRecipient())
        ->post(route('equipment-distributions.return', $distribution))
        ->assertRedirect();

    expect($distribution->refresh()->status)->toBe('accepted');
});

test('a pending distribution can be moved to a room; an answered one cannot be changed or deleted', function () {
    $distribution = EquipmentDistribution::create(['equipment_id' => $this->equipment->id, 'employee_id' => $this->employee->id, 'assigned_date' => '2026-11-01', 'status' => 'pending']);

    actingAs($this->admin)
        ->put(route('equipment-distributions.update', $distribution), [
            'equipment_id' => $this->equipment->id,
            'employee_id' => null,
            'room_id' => $this->room->id,
            'assigned_date' => '2026-11-05',
        ])
        ->assertSessionHasNoErrors();

    expect($distribution->refresh())
        ->employee_id->toBeNull()
        ->room_id->toBe($this->room->id)
        ->status->toBe('pending');

    $distribution->update(['status' => 'accepted']);

    actingAs($this->admin)
        ->put(route('equipment-distributions.update', $distribution), [
            'equipment_id' => $this->equipment->id,
            'employee_id' => $this->employee->id,
            'assigned_date' => '2026-11-09',
        ])
        ->assertRedirect();

    actingAs($this->admin)
        ->delete(route('equipment-distributions.destroy', $distribution))
        ->assertRedirect();

    expect($distribution->refresh())
        ->room_id->toBe($this->room->id)
        ->status->toBe('accepted');
});

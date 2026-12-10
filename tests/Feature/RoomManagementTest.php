<?php

use App\Models\Asset;
use App\Models\Building;
use App\Models\Employee;
use App\Models\Permission;
use App\Models\Room;
use App\Models\RoomUsage;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    foreach (['room.view', 'room.manage', 'building.view', 'building.manage'] as $permission) {
        Permission::findOrCreate($permission, 'web');
    }

    $this->manager = User::factory()->create();
    $this->manager->givePermissionTo(['room.view', 'room.manage', 'building.view', 'building.manage']);

    $this->viewer = User::factory()->create();
    $this->viewer->givePermissionTo(['room.view', 'building.view']);
});

/** A room whose asset has the given status. */
function roomWithStatus(string $status, array $attributes = []): Room
{
    $asset = Asset::factory()->create(['type' => 'room', 'status' => $status]);

    return Room::factory()->create(['id' => $asset->id, ...$attributes]);
}

/** A valid room form submission. */
function roomPayload(Building $building, Employee $employee, array $overrides = []): array
{
    return [
        'name' => 'Lab 101',
        'code' => 'R-101',
        'building_id' => $building->id,
        'floor' => '1',
        'capacity' => 40,
        'is_public' => true,
        'responsible_employee_id' => $employee->id,
        'asset_name' => 'Lab 101 Asset',
        'asset_code' => 'AST-R-101',
        'acquisition_type' => 'procurement',
        'acquisition_date' => '2024-01-15',
        'acquisition_cost' => 150000000,
        'condition' => 'good',
        'status' => 'available',
        ...$overrides,
    ];
}

test('the room list filters by building and status and summarises every room', function () {
    $science = Building::factory()->create(['name' => 'Science Center']);
    $library = Building::factory()->create(['name' => 'Library']);
    $lab = roomWithStatus('available', ['building_id' => $science->id, 'capacity' => 30]);
    roomWithStatus('maintenance', ['building_id' => $science->id, 'capacity' => 20]);
    roomWithStatus('available', ['building_id' => $library->id, 'capacity' => 50]);

    actingAs($this->viewer)
        ->get(route('rooms.index', ['building' => $science->id, 'status' => 'available']))
        ->assertInertia(fn ($page) => $page
            ->component('rooms/index')
            ->has('rooms.data', 1)
            ->where('rooms.data.0.id', $lab->id)
            ->where('summary.total', 3)
            ->where('summary.available', 2)
            ->where('summary.maintenance', 1)
            ->where('summary.capacity', 100)
            ->has('buildings', 2)
            ->has('employees'));
});

test('a manager can add a room together with its asset record', function () {
    $building = Building::factory()->create();
    $employee = Employee::factory()->create();

    actingAs($this->manager)
        ->from(route('rooms.index'))
        ->post(route('rooms.store'), roomPayload($building, $employee))
        ->assertRedirect(route('rooms.index'))
        ->assertSessionHasNoErrors();

    $room = Room::where('code', 'R-101')->firstOrFail();
    expect($room->asset)
        ->code->toBe('AST-R-101')
        ->type->toBe('room')
        ->status->toBe('available');
});

test('editing a room keeps its own codes and updates the asset', function () {
    $room = roomWithStatus('available');
    $room->asset->update(['code' => 'AST-KEEP']);
    $room->update(['code' => 'R-KEEP']);

    actingAs($this->manager)
        ->from(route('rooms.show', $room))
        ->put(route('rooms.update', $room), roomPayload($room->building, $room->responsibleEmployee, [
            'name' => 'Renamed Lab',
            'code' => 'R-KEEP',
            'asset_code' => 'AST-KEEP',
            'status' => 'maintenance',
        ]))
        ->assertRedirect(route('rooms.show', $room))
        ->assertSessionHasNoErrors();

    expect($room->refresh()->name)->toBe('Renamed Lab')
        ->and($room->asset->status)->toBe('maintenance');
});

test('a room with bookings cannot be deleted, so its history is kept', function () {
    $room = roomWithStatus('available');
    RoomUsage::factory()->create(['room_id' => $room->id]);

    actingAs($this->manager)
        ->from(route('rooms.show', $room))
        ->delete(route('rooms.destroy', $room))
        ->assertRedirect(route('rooms.show', $room));

    $this->assertModelExists($room);
    expect(RoomUsage::count())->toBe(1);
});

test('an unused room is deleted with its asset record', function () {
    $room = roomWithStatus('available');
    $assetId = $room->id;

    actingAs($this->manager)
        ->delete(route('rooms.destroy', $room))
        ->assertRedirect(route('rooms.index'));

    $this->assertModelMissing($room);
    expect(Asset::find($assetId))->toBeNull();
});

test('the room detail page provides usage counts and the form options', function () {
    $room = roomWithStatus('available');
    RoomUsage::factory()->count(2)->create(['room_id' => $room->id]);

    actingAs($this->viewer)
        ->get(route('rooms.show', $room))
        ->assertInertia(fn ($page) => $page
            ->component('rooms/show')
            ->where('room.room_usages_count', 2)
            ->where('room.room_maintenance_requests_count', 0)
            ->has('buildings')
            ->has('employees'));
});

test('the building detail page lists its rooms', function () {
    $building = Building::factory()->create();
    roomWithStatus('available', ['building_id' => $building->id, 'capacity' => 25]);
    roomWithStatus('available', ['building_id' => $building->id, 'capacity' => 15]);

    actingAs($this->viewer)
        ->get(route('buildings.show', $building))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('buildings/show')
            ->has('building.rooms', 2)
            ->where('building.rooms_count', 2)
            ->where('building.rooms_sum_capacity', 40));
});

test('a building with rooms cannot be deleted', function () {
    $building = Building::factory()->create();
    roomWithStatus('available', ['building_id' => $building->id]);

    actingAs($this->manager)
        ->from(route('buildings.index'))
        ->delete(route('buildings.destroy', $building))
        ->assertRedirect(route('buildings.index'));

    $this->assertModelExists($building);
    expect(Room::count())->toBe(1);
});

test('a manager can add, rename and delete an empty building', function () {
    actingAs($this->manager)
        ->from(route('buildings.index'))
        ->post(route('buildings.store'), ['name' => 'Science Center', 'code' => 'SC-01'])
        ->assertRedirect(route('buildings.index'));

    $building = Building::where('code', 'SC-01')->firstOrFail();

    actingAs($this->manager)
        ->from(route('buildings.show', $building))
        ->put(route('buildings.update', $building), ['name' => 'Science Hall', 'code' => 'SC-01'])
        ->assertRedirect(route('buildings.show', $building))
        ->assertSessionHasNoErrors();

    expect($building->refresh()->name)->toBe('Science Hall');

    actingAs($this->manager)
        ->delete(route('buildings.destroy', $building))
        ->assertRedirect(route('buildings.index'));

    $this->assertModelMissing($building);
});

test('viewers cannot change rooms or buildings', function () {
    $room = roomWithStatus('available');

    actingAs($this->viewer)
        ->post(route('rooms.store'), roomPayload($room->building, $room->responsibleEmployee, ['code' => 'R-NEW', 'asset_code' => 'AST-NEW']))
        ->assertForbidden();
    actingAs($this->viewer)->delete(route('rooms.destroy', $room))->assertForbidden();
    actingAs($this->viewer)
        ->post(route('buildings.store'), ['name' => 'X', 'code' => 'X'])
        ->assertForbidden();

    $this->assertModelExists($room);
});

test('a room may have no responsible employee, and losing one keeps the room', function () {
    $building = Building::factory()->create();
    $employee = Employee::factory()->create();

    actingAs($this->manager)
        ->post(route('rooms.store'), roomPayload($building, $employee, ['responsible_employee_id' => null]))
        ->assertSessionHasNoErrors();

    $room = Room::factory()->create(['responsible_employee_id' => $employee->id]);
    User::find($employee->id)->delete();

    expect(Room::where('code', 'R-101')->value('responsible_employee_id'))->toBeNull()
        ->and($room->refresh()->responsible_employee_id)->toBeNull();
});

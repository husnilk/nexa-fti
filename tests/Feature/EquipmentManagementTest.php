<?php

use App\Models\Employee;
use App\Models\Equipment;
use App\Models\EquipmentCategory;
use App\Models\EquipmentDistribution;
use App\Models\EquipmentMaintenanceRequest;
use App\Models\EquipmentModel;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);

    Permission::findOrCreate('equipment.view', 'web');
    Permission::findOrCreate('equipment.manage', 'web');
    app(PermissionRegistrar::class)->forgetCachedPermissions();

    $this->manager = User::factory()->create();
    $this->manager->givePermissionTo(['equipment.view', 'equipment.manage']);

    $this->viewer = User::factory()->create();
    $this->viewer->givePermissionTo('equipment.view');
});

/**
 * A valid equipment form submission.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function equipmentPayload(array $overrides = []): array
{
    return [
        'equipment_model_id' => EquipmentModel::factory()->create()->id,
        'equipment_number' => 'EQ-2026-001',
        'serial_number' => 'SN-0001',
        'acquisition_date' => '2026-01-15',
        'acquisition_cost' => '15000000',
        'residual_value' => '1500000',
        'useful_life' => 5,
        'condition' => 'good',
        'status' => 'available',
        'notes' => null,
        ...$overrides,
    ];
}

test('the equipment list filters by search, status, condition and category and counts units by status', function () {
    $laptops = EquipmentCategory::factory()->create(['name' => 'Laptops']);
    $thinkpad = EquipmentModel::factory()->create(['equipment_category_id' => $laptops->id, 'brand' => 'Lenovo', 'model_name' => 'ThinkPad T14']);
    $projector = EquipmentModel::factory()->create(['brand' => 'Epson', 'model_name' => 'EB-X06']);

    Equipment::factory()->create(['equipment_model_id' => $thinkpad->id, 'equipment_number' => 'EQ-001', 'status' => 'available', 'condition' => 'good']);
    Equipment::factory()->create(['equipment_model_id' => $thinkpad->id, 'equipment_number' => 'EQ-002', 'status' => 'in_use', 'condition' => 'good']);
    Equipment::factory()->create(['equipment_model_id' => $thinkpad->id, 'equipment_number' => 'EQ-003', 'status' => 'available', 'condition' => 'damaged']);
    Equipment::factory()->create(['equipment_model_id' => $projector->id, 'equipment_number' => 'EQ-004', 'status' => 'maintenance', 'condition' => 'good']);

    $this->actingAs($this->viewer)
        ->get(route('equipment.index', ['search' => 'ThinkPad', 'status' => 'available', 'condition' => 'good', 'category' => $laptops->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/index')
            ->has('equipment.data', 1)
            ->where('equipment.data.0.equipment_number', 'EQ-001')
            ->where('equipment.data.0.equipment_model.equipment_category.name', 'Laptops')
            ->where('summary.total', 4)
            ->where('summary.available', 2)
            ->where('summary.in_use', 1)
            ->where('summary.maintenance', 1)
            ->where('filters.status', 'available')
            ->has('equipmentModels', 2));
});

test('equipment is created and the user returns to the page they came from', function () {
    $payload = equipmentPayload();

    $this->actingAs($this->manager)
        ->from(route('equipment.index'))
        ->post(route('equipment.store'), $payload)
        ->assertRedirect(route('equipment.index'))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('equipment', [
        'equipment_number' => 'EQ-2026-001',
        'equipment_model_id' => $payload['equipment_model_id'],
        'condition' => 'good',
    ]);
});

test('equipment rejects a duplicate number, a residual value above the cost and an unknown condition', function () {
    Equipment::factory()->create(['equipment_number' => 'EQ-2026-001']);

    $this->actingAs($this->manager)
        ->post(route('equipment.store'), equipmentPayload([
            'residual_value' => '20000000',
            'condition' => 'new',
        ]))
        ->assertSessionHasErrors(['equipment_number', 'residual_value', 'condition']);
});

test('equipment keeps its own number and serial when edited', function () {
    $equipment = Equipment::factory()->create(['equipment_number' => 'EQ-2026-001', 'serial_number' => 'SN-0001', 'status' => 'available']);

    $this->actingAs($this->manager)
        ->from(route('equipment.show', $equipment))
        ->patch(route('equipment.update', $equipment), equipmentPayload([
            'equipment_model_id' => $equipment->equipment_model_id,
            'status' => 'maintenance',
        ]))
        ->assertRedirect(route('equipment.show', $equipment))
        ->assertSessionHasNoErrors();

    expect($equipment->refresh()->status)->toBe('maintenance');
});

test('the equipment page shows the current holder and its history', function () {
    $equipment = Equipment::factory()->create();
    $holder = Employee::factory()->create(['name' => 'Rina Holder']);

    EquipmentDistribution::factory()->create([
        'equipment_id' => $equipment->id,
        'employee_id' => $holder->id,
        'room_id' => null,
        'assigned_date' => '2026-03-01',
        'returned_date' => null,
        'status' => 'accepted',
    ]);
    EquipmentDistribution::factory()->create([
        'equipment_id' => $equipment->id,
        'assigned_date' => '2025-01-01',
        'returned_date' => '2025-06-01',
        'status' => 'returned',
    ]);
    EquipmentMaintenanceRequest::factory()->create(['equipment_id' => $equipment->id]);

    $this->actingAs($this->viewer)
        ->get(route('equipment.show', $equipment))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('equipment.id', $equipment->id)
            ->where('currentDistribution.employee.name', 'Rina Holder')
            ->has('distributions', 2)
            ->has('maintenanceRequests', 1)
            ->where('counts.distributions', 2)
            ->where('counts.usages', 0));
});

test('equipment with history is not deleted, unused equipment is', function () {
    $used = Equipment::factory()->create();
    EquipmentMaintenanceRequest::factory()->create(['equipment_id' => $used->id]);
    $unused = Equipment::factory()->create();

    $this->actingAs($this->manager)
        ->from(route('equipment.index'))
        ->delete(route('equipment.destroy', $used))
        ->assertRedirect(route('equipment.index'));

    $this->actingAs($this->manager)
        ->delete(route('equipment.destroy', $unused))
        ->assertRedirect(route('equipment.index'));

    $this->assertDatabaseHas('equipment', ['id' => $used->id]);
    $this->assertDatabaseMissing('equipment', ['id' => $unused->id]);
});

test('the model list filters by search and category and counts units', function () {
    $laptops = EquipmentCategory::factory()->create(['name' => 'Laptops']);
    $thinkpad = EquipmentModel::factory()->create(['equipment_category_id' => $laptops->id, 'brand' => 'Lenovo', 'model_name' => 'ThinkPad T14']);
    EquipmentModel::factory()->create(['equipment_category_id' => $laptops->id, 'brand' => 'Dell', 'model_name' => 'Latitude 5440']);
    EquipmentModel::factory()->create(['brand' => 'Lenovo', 'model_name' => 'ThinkVision']);
    Equipment::factory()->count(2)->create(['equipment_model_id' => $thinkpad->id]);

    $this->actingAs($this->viewer)
        ->get(route('equipment-models.index', ['search' => 'Lenovo', 'category' => $laptops->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/models/index')
            ->has('equipmentModels.data', 1)
            ->where('equipmentModels.data.0.model_name', 'ThinkPad T14')
            ->where('equipmentModels.data.0.equipment_count', 2)
            ->where('summary.total', 3)
            ->where('summary.units', 2)
            ->where('summary.without_units', 2));
});

test('a model is created, and a second one with the same brand and name is rejected', function () {
    $category = EquipmentCategory::factory()->create();
    $payload = [
        'equipment_category_id' => $category->id,
        'brand' => 'Lenovo',
        'manufacturer' => 'Lenovo Group',
        'model_name' => 'ThinkPad T14',
        'specification' => '14 inch, 16 GB RAM',
        'default_useful_life' => 5,
    ];

    $this->actingAs($this->manager)
        ->from(route('equipment-models.index'))
        ->post(route('equipment-models.store'), $payload)
        ->assertRedirect(route('equipment-models.index'))
        ->assertSessionHasNoErrors();

    $this->actingAs($this->manager)
        ->post(route('equipment-models.store'), $payload)
        ->assertSessionHasErrors('model_name');

    expect(EquipmentModel::where('model_name', 'ThinkPad T14')->count())->toBe(1);
});

test('the model page lists its units with a status summary', function () {
    $model = EquipmentModel::factory()->create();
    Equipment::factory()->create(['equipment_model_id' => $model->id, 'equipment_number' => 'EQ-B', 'status' => 'in_use']);
    Equipment::factory()->create(['equipment_model_id' => $model->id, 'equipment_number' => 'EQ-A', 'status' => 'available']);
    Equipment::factory()->create();

    $this->actingAs($this->viewer)
        ->get(route('equipment-models.show', $model))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/models/show')
            ->has('units', 2)
            ->where('units.0.equipment_number', 'EQ-A')
            ->where('unitSummary.total', 2)
            ->where('unitSummary.in_use', 1));
});

test('a model with units is not deleted, an unused model is', function () {
    $used = EquipmentModel::factory()->create();
    Equipment::factory()->create(['equipment_model_id' => $used->id]);
    $unused = EquipmentModel::factory()->create();

    $this->actingAs($this->manager)
        ->from(route('equipment-models.index'))
        ->delete(route('equipment-models.destroy', $used))
        ->assertRedirect(route('equipment-models.index'));

    $this->actingAs($this->manager)
        ->delete(route('equipment-models.destroy', $unused))
        ->assertRedirect(route('equipment-models.index'));

    $this->assertDatabaseHas('equipment_models', ['id' => $used->id]);
    $this->assertDatabaseMissing('equipment_models', ['id' => $unused->id]);
});

test('users who may only view equipment cannot change it', function (string $method, string $route, bool $needsRecord) {
    $parameters = match (true) {
        ! $needsRecord => [],
        str_starts_with($route, 'equipment-models') => [EquipmentModel::factory()->create()],
        default => [Equipment::factory()->create()],
    };

    $this->actingAs($this->viewer)
        ->{$method}(route($route, $parameters), [])
        ->assertForbidden();
})->with([
    ['post', 'equipment.store', false],
    ['patch', 'equipment.update', true],
    ['delete', 'equipment.destroy', true],
    ['post', 'equipment-models.store', false],
    ['patch', 'equipment-models.update', true],
    ['delete', 'equipment-models.destroy', true],
]);

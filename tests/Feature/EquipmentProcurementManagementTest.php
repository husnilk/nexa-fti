<?php

use App\Models\Employee;
use App\Models\EquipmentModel;
use App\Models\EquipmentProcurement;
use App\Models\EquipmentReceipt;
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

    $this->managerEmployee = Employee::factory()->create(['name' => 'Maya Manager']);
    $this->manager = User::find($this->managerEmployee->id);
    $this->manager->syncRoles([]);
    $this->manager->givePermissionTo(['equipment.view', 'equipment.manage']);

    $this->viewer = User::factory()->create();
    $this->viewer->givePermissionTo('equipment.view');

    $this->laptop = EquipmentModel::factory()->create(['brand' => 'Lenovo', 'model_name' => 'ThinkPad T14']);
    $this->projector = EquipmentModel::factory()->create(['brand' => 'Epson', 'model_name' => 'EB-X06']);
});

/**
 * A valid procurement form submission.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function equipmentProcurementPayload(array $overrides = []): array
{
    return [
        'title' => 'Lab refresh',
        'description' => 'Replace the oldest lab machines.',
        'request_date' => '2026-11-30',
        'status' => 'pending',
        'items' => [
            ['equipment_model_id' => test()->laptop->id, 'quantity' => 5, 'estimated_unit_price' => 15000000, 'specification' => '16 GB RAM'],
        ],
        ...$overrides,
    ];
}

/**
 * A procurement with one item line.
 */
function equipmentProcurement(array $attributes = []): EquipmentProcurement
{
    $procurement = EquipmentProcurement::factory()->create($attributes);
    $procurement->equipmentProcurementItems()->create([
        'equipment_model_id' => test()->laptop->id,
        'name' => 'Lenovo ThinkPad T14',
        'quantity' => 2,
        'estimated_unit_price' => 1000,
    ]);

    return $procurement;
}

test('the procurement list filters by search and status, counts by status and totals the estimate', function () {
    equipmentProcurement(['title' => 'Lab laptops', 'status' => 'pending', 'requested_by' => $this->managerEmployee->id]);
    EquipmentProcurement::factory()->create(['title' => 'Lab projectors', 'status' => 'approved']);
    EquipmentProcurement::factory()->create(['title' => 'Office chairs', 'status' => 'pending']);
    EquipmentProcurement::factory()->create(['title' => 'Old plan', 'status' => 'completed']);

    $this->actingAs($this->viewer)
        ->get(route('equipment-procurements.index', ['search' => 'Lab', 'status' => 'pending']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/procurements/index')
            ->has('procurements.data', 1)
            ->where('procurements.data.0.title', 'Lab laptops')
            ->where('procurements.data.0.requester.name', 'Maya Manager')
            ->where('procurements.data.0.equipment_procurement_items_count', 1)
            ->where('procurements.data.0.estimated_total', 2000)
            ->where('summary.total', 4)
            ->where('summary.pending', 2)
            ->where('summary.approved', 1)
            ->where('summary.completed', 1)
            ->where('canManage', false));
});

test('a procurement is filed for the signed-in employee with a yearly number and lines named after their models', function () {
    $this->travelTo('2026-11-30 09:00');

    $this->actingAs($this->manager)
        ->from(route('equipment-procurements.index'))
        ->post(route('equipment-procurements.store'), equipmentProcurementPayload())
        ->assertRedirect(route('equipment-procurements.index'))
        ->assertSessionHasNoErrors();

    $this->actingAs($this->manager)
        ->post(route('equipment-procurements.store'), equipmentProcurementPayload(['title' => 'Second', 'status' => 'draft']));

    $first = EquipmentProcurement::where('title', 'Lab refresh')->sole();
    $second = EquipmentProcurement::where('title', 'Second')->sole();

    expect($first->procurement_number)->toBe('PRC-2026-0001')
        ->and($first->status)->toBe('pending')
        ->and($first->requested_by)->toBe($this->managerEmployee->id)
        ->and($second->procurement_number)->toBe('PRC-2026-0002')
        ->and($second->status)->toBe('draft');

    $this->assertDatabaseHas('equipment_procurement_items', [
        'equipment_procurement_id' => $first->id,
        'equipment_model_id' => $this->laptop->id,
        'name' => 'Lenovo ThinkPad T14',
        'quantity' => 5,
    ]);
});

test('a procurement needs items, cannot list a model twice and needs an employee to file it', function () {
    $this->actingAs($this->manager)
        ->post(route('equipment-procurements.store'), equipmentProcurementPayload(['items' => []]))
        ->assertSessionHasErrors('items');

    $this->actingAs($this->manager)
        ->post(route('equipment-procurements.store'), equipmentProcurementPayload(['items' => [
            ['equipment_model_id' => $this->laptop->id, 'quantity' => 1],
            ['equipment_model_id' => $this->laptop->id, 'quantity' => 2],
        ]]))
        ->assertSessionHasErrors('items.0.equipment_model_id');

    $noEmployee = User::factory()->create();
    $noEmployee->givePermissionTo('equipment.manage');

    $this->actingAs($noEmployee)
        ->post(route('equipment-procurements.store'), equipmentProcurementPayload())
        ->assertSessionHasErrors('title');

    expect(EquipmentProcurement::count())->toBe(0);
});

test('editing replaces the item lines, and only draft or pending procurements can be edited', function () {
    $pending = equipmentProcurement(['status' => 'pending']);
    $approved = equipmentProcurement(['status' => 'approved', 'title' => 'Signed off']);
    $payload = equipmentProcurementPayload(['title' => 'Projectors instead', 'items' => [
        ['equipment_model_id' => $this->projector->id, 'quantity' => 3],
    ]]);

    $this->actingAs($this->manager)
        ->put(route('equipment-procurements.update', $pending), $payload)
        ->assertSessionHasNoErrors();

    expect($pending->refresh()->title)->toBe('Projectors instead')
        ->and($pending->equipmentProcurementItems()->pluck('name')->all())->toBe(['Epson EB-X06']);

    $this->actingAs($this->manager)->put(route('equipment-procurements.update', $approved), $payload);

    expect($approved->refresh()->title)->toBe('Signed off')
        ->and($approved->equipmentProcurementItems()->pluck('name')->all())->toBe(['Lenovo ThinkPad T14']);
});

test('approving a pending procurement records who approved it, and it cannot be decided twice', function () {
    $procurement = equipmentProcurement(['status' => 'pending']);

    $this->actingAs($this->manager)
        ->post(route('equipment-procurements.approve', $procurement), ['notes' => 'Within budget'])
        ->assertSessionHasNoErrors();

    expect($procurement->refresh()->status)->toBe('approved')
        ->and($procurement->approved_by)->toBe($this->managerEmployee->id)
        ->and($procurement->approved_at)->not->toBeNull();

    $this->assertDatabaseHas('equipment_procurement_approvals', [
        'equipment_procurement_id' => $procurement->id,
        'approver_id' => $this->managerEmployee->id,
        'status' => 'approved',
        'notes' => 'Within budget',
    ]);

    $this->actingAs($this->manager)
        ->post(route('equipment-procurements.reject', $procurement), ['notes' => 'Changed my mind']);

    expect($procurement->refresh()->status)->toBe('approved')
        ->and($procurement->equipmentProcurementApprovals()->count())->toBe(1);
});

test('rejecting a procurement needs a reason', function () {
    $procurement = equipmentProcurement(['status' => 'pending']);

    $this->actingAs($this->manager)
        ->post(route('equipment-procurements.reject', $procurement), [])
        ->assertSessionHasErrors('notes');

    $this->actingAs($this->manager)
        ->post(route('equipment-procurements.reject', $procurement), ['notes' => 'Too expensive'])
        ->assertSessionHasNoErrors();

    expect($procurement->refresh()->status)->toBe('rejected')
        ->and($procurement->approved_by)->toBeNull();
});

test('a pending procurement can be cancelled and then deleted, but an approved one cannot be deleted', function () {
    $pending = equipmentProcurement(['status' => 'pending']);
    $approved = equipmentProcurement(['status' => 'approved']);

    $this->actingAs($this->manager)->post(route('equipment-procurements.cancel', $pending));
    expect($pending->refresh()->status)->toBe('cancelled');

    $this->actingAs($this->manager)->post(route('equipment-procurements.cancel', $approved));
    expect($approved->refresh()->status)->toBe('approved');

    $this->actingAs($this->manager)
        ->delete(route('equipment-procurements.destroy', $pending))
        ->assertRedirect(route('equipment-procurements.index'));
    $this->actingAs($this->manager)->delete(route('equipment-procurements.destroy', $approved));

    expect(EquipmentProcurement::pluck('id')->all())->toBe([$approved->id]);
    $this->assertDatabaseMissing('equipment_procurement_items', ['equipment_procurement_id' => $pending->id]);
});

test('the procurement page shows its requester, lines, decisions and receipts', function () {
    $procurement = equipmentProcurement(['status' => 'approved', 'requested_by' => $this->managerEmployee->id]);
    $procurement->equipmentProcurementApprovals()->create([
        'approver_id' => $this->managerEmployee->id,
        'level' => 1,
        'status' => 'approved',
        'approved_at' => now(),
    ]);
    EquipmentReceipt::create([
        'equipment_procurement_id' => $procurement->id,
        'receipt_number' => 'RCV-0001',
        'receipt_date' => '2026-11-30',
        'received_by' => $this->managerEmployee->id,
    ]);

    $this->actingAs($this->viewer)
        ->get(route('equipment-procurements.show', $procurement))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/procurements/show')
            ->where('procurement.requester.name', 'Maya Manager')
            ->has('procurement.equipment_procurement_items', 1)
            ->where('procurement.equipment_procurement_items.0.equipment_model.model_name', 'ThinkPad T14')
            ->has('procurement.equipment_procurement_approvals', 1)
            ->where('procurement.equipment_procurement_approvals.0.approver.name', 'Maya Manager')
            ->has('procurement.equipment_receipts', 1)
            ->where('canManage', false));
});

test('users who may only view equipment cannot change procurements', function (string $method, string $route) {
    $procurement = equipmentProcurement(['status' => 'pending']);
    $parameters = $route === 'equipment-procurements.store' ? [] : [$procurement];

    $this->actingAs($this->viewer)
        ->{$method}(route($route, $parameters), equipmentProcurementPayload())
        ->assertForbidden();
})->with([
    ['post', 'equipment-procurements.store'],
    ['put', 'equipment-procurements.update'],
    ['delete', 'equipment-procurements.destroy'],
    ['post', 'equipment-procurements.cancel'],
    ['post', 'equipment-procurements.approve'],
    ['post', 'equipment-procurements.reject'],
]);

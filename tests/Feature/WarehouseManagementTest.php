<?php

use App\Models\Employee;
use App\Models\Inventory;
use App\Models\InventoryTransaction;
use App\Models\Organization;
use App\Models\Permission;
use App\Models\User;
use App\Models\Warehouse;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\assertDatabaseHas;
use function Pest\Laravel\assertDatabaseMissing;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    $this->manager = User::find(Employee::factory()->create()->id);
    $this->manager->syncRoles([]);
    $this->manager->givePermissionTo(Permission::findOrCreate('inventory.manage', 'web'));
});

test('the warehouse list shows how many items and units each warehouse holds', function () {
    $warehouse = Warehouse::factory()->create();
    Inventory::factory()->create(['warehouse_id' => $warehouse->id, 'quantity' => 30]);
    Inventory::factory()->create(['warehouse_id' => $warehouse->id, 'quantity' => 12]);
    $empty = Warehouse::factory()->create();

    actingAs($this->manager)
        ->get(route('inventory-warehouses.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('inventory/warehouses/index')
            ->where('warehouses', fn ($warehouses) => collect($warehouses)->contains(fn ($row) => $row['id'] === $warehouse->id
                && $row['inventories_count'] === 2
                && (int) $row['inventories_sum_quantity'] === 42
                && $row['organization']['id'] === $warehouse->organization_id)
                && collect($warehouses)->contains(fn ($row) => $row['id'] === $empty->id && $row['inventories_count'] === 0))
            ->has('organizations')
        );
});

test('the warehouse page shows its stock and only its own stock movements', function () {
    $warehouse = Warehouse::factory()->create();
    $line = Inventory::factory()->create(['warehouse_id' => $warehouse->id, 'quantity' => 7]);
    Inventory::factory()->create();
    $transaction = InventoryTransaction::factory()->create([
        'warehouse_id' => $warehouse->id,
        'item_id' => $line->item_id,
        'type' => 'in',
        'quantity' => 7,
        'balance_after' => 7,
    ]);
    InventoryTransaction::factory()->create();

    actingAs($this->manager)
        ->get(route('inventory-warehouses.show', $warehouse))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('inventory/warehouses/show')
            ->where('warehouse.id', $warehouse->id)
            ->where('warehouse.inventories_count', 1)
            ->has('stock', 1)
            ->where('stock.0.id', $line->id)
            ->where('stock.0.item.id', $line->item_id)
            ->has('transactions', 1)
            ->where('transactions.0.id', $transaction->id)
            ->has('organizations')
        );
});

test('a warehouse can be created, updated and deleted', function () {
    $organization = Organization::factory()->create();

    actingAs($this->manager)
        ->from(route('inventory-warehouses.index'))
        ->post(route('inventory-warehouses.store'), [
            'organization_id' => $organization->id,
            'code' => 'WH-FTI',
            'name' => 'Gudang FTI',
            'description' => null,
            'is_active' => true,
        ])
        ->assertRedirect(route('inventory-warehouses.index'))
        ->assertInertiaFlash('toast.type', 'success');

    $warehouse = Warehouse::where('code', 'WH-FTI')->sole();

    actingAs($this->manager)
        ->from(route('inventory-warehouses.show', $warehouse))
        ->patch(route('inventory-warehouses.update', $warehouse), [
            'organization_id' => $organization->id,
            'code' => 'WH-FTI',
            'name' => 'Gudang Utama FTI',
            'is_active' => false,
        ])
        ->assertRedirect(route('inventory-warehouses.show', $warehouse));

    assertDatabaseHas('warehouses', ['id' => $warehouse->id, 'name' => 'Gudang Utama FTI', 'is_active' => false]);

    actingAs($this->manager)
        ->from(route('inventory-warehouses.show', $warehouse))
        ->delete(route('inventory-warehouses.destroy', $warehouse))
        ->assertRedirect(route('inventory-warehouses.index'));

    assertDatabaseMissing('warehouses', ['id' => $warehouse->id]);
});

test('users without inventory.manage cannot see warehouses', function () {
    $user = User::find(Employee::factory()->create()->id);
    $user->syncRoles([]);
    $warehouse = Warehouse::factory()->create();

    actingAs($user)->get(route('inventory-warehouses.index'))->assertForbidden();
    actingAs($user)->get(route('inventory-warehouses.show', $warehouse))->assertForbidden();
});

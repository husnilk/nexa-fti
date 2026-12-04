<?php

use App\Models\Employee;
use App\Models\Inventory;
use App\Models\InventoryProcurementItem;
use App\Models\InventoryRequestItem;
use App\Models\Item;
use App\Models\ItemCategory;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Models\Warehouse;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\assertDatabaseEmpty;
use function Pest\Laravel\assertDatabaseHas;
use function Pest\Laravel\assertDatabaseMissing;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    Permission::findOrCreate('inventory.manage', 'web');
    $superAdminRole = Role::findOrCreate('super-admin', 'web');

    $this->adminEmployee = Employee::factory()->create();
    $this->admin = User::find($this->adminEmployee->id);
    $this->admin->assignRole($superAdminRole);

    $this->category = ItemCategory::factory()->create();
    Storage::fake('public');
});

test('user with inventory.manage permission can view items with categories and variants', function () {
    $item = Item::factory()->create([
        'item_category_id' => $this->category->id,
        'name' => 'Laptop Backpack',
        'code' => 'ITM-BP-01',
    ]);

    $item->variants()->create(['name' => 'Black']);
    $item->variants()->create(['name' => 'Grey']);

    actingAs($this->admin)
        ->get(route('inventory-items.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('inventory/items/index')
            ->has('items.data', 1)
            ->where('items.data.0.name', 'Laptop Backpack')
            ->where('items.data.0.variants_count', 2)
        );
});

test('can create item without picture and without variants', function () {
    actingAs($this->admin)
        ->post(route('inventory-items.store'), [
            'item_category_id' => $this->category->id,
            'name' => 'Basic Pen',
            'code' => 'ITM-PEN-01',
            'unit' => 'pcs',
            'minimal_quantity' => 10,
            'description' => 'A simple ballpoint pen',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    assertDatabaseHas('items', [
        'name' => 'Basic Pen',
        'code' => 'ITM-PEN-01',
        'picture' => null,
    ]);

    $item = Item::where('code', 'ITM-PEN-01')->firstOrFail();
    expect($item->variants)->toBeEmpty();
});

test('can create item with picture and multiple variants', function () {
    $file = UploadedFile::fake()->image('backpack.jpg');

    actingAs($this->admin)
        ->post(route('inventory-items.store'), [
            'item_category_id' => $this->category->id,
            'name' => 'T-Shirt',
            'code' => 'ITM-TSH-01',
            'unit' => 'pcs',
            'minimal_quantity' => 5,
            'description' => 'Cotton t-shirt',
            'picture' => $file,
            'variants' => ['Black', 'White', 'Blue'],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    $item = Item::where('code', 'ITM-TSH-01')->firstOrFail();
    expect($item->picture)->not->toBeNull();
    Storage::disk('public')->assertExists($item->picture);

    assertDatabaseHas('item_variants', [
        'item_id' => $item->id,
        'name' => 'Black',
    ]);
    assertDatabaseHas('item_variants', [
        'item_id' => $item->id,
        'name' => 'White',
    ]);
    assertDatabaseHas('item_variants', [
        'item_id' => $item->id,
        'name' => 'Blue',
    ]);
    expect($item->variants)->toHaveCount(3);
});

test('can update item details, replace picture, and update variants', function () {
    $oldFile = UploadedFile::fake()->image('old.jpg');
    $oldPath = $oldFile->store('items', 'public');

    $item = Item::factory()->create([
        'item_category_id' => $this->category->id,
        'name' => 'Old Name',
        'code' => 'ITM-OLD-01',
        'picture' => $oldPath,
    ]);

    $item->variants()->create(['name' => 'Old Variant']);

    $newFile = UploadedFile::fake()->image('new.jpg');

    actingAs($this->admin)
        ->put(route('inventory-items.update', $item), [
            'item_category_id' => $this->category->id,
            'name' => 'New Name',
            'code' => 'ITM-OLD-01',
            'unit' => 'pcs',
            'minimal_quantity' => 12,
            'picture' => $newFile,
            'variants' => ['Red', 'Green'],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    $item->refresh();

    expect($item->name)->toBe('New Name');
    expect($item->picture)->not->toBe($oldPath);
    Storage::disk('public')->assertMissing($oldPath);
    Storage::disk('public')->assertExists($item->picture);

    assertDatabaseMissing('item_variants', ['name' => 'Old Variant']);
    assertDatabaseHas('item_variants', ['item_id' => $item->id, 'name' => 'Red']);
    assertDatabaseHas('item_variants', ['item_id' => $item->id, 'name' => 'Green']);
    expect($item->variants)->toHaveCount(2);
});

test('can remove picture from an item', function () {
    $oldFile = UploadedFile::fake()->image('backpack.jpg');
    $oldPath = $oldFile->store('items', 'public');

    $item = Item::factory()->create([
        'item_category_id' => $this->category->id,
        'code' => 'ITM-RM-01',
        'picture' => $oldPath,
    ]);

    actingAs($this->admin)
        ->put(route('inventory-items.update', $item), [
            'item_category_id' => $this->category->id,
            'name' => $item->name,
            'code' => $item->code,
            'unit' => $item->unit,
            'minimal_quantity' => $item->minimal_quantity,
            'remove_picture' => true,
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    $item->refresh();

    expect($item->picture)->toBeNull();
    Storage::disk('public')->assertMissing($oldPath);
});

test('can update item with new picture using method spoofing POST with _method PUT', function () {
    $item = Item::factory()->create([
        'item_category_id' => $this->category->id,
        'code' => 'ITM-SPOOF-01',
    ]);

    $newFile = UploadedFile::fake()->image('updated.png');

    actingAs($this->admin)
        ->post(route('inventory-items.update', $item), [
            '_method' => 'PUT',
            'item_category_id' => $this->category->id,
            'name' => 'Updated Name',
            'code' => 'ITM-SPOOF-01',
            'unit' => 'pcs',
            'minimal_quantity' => 10,
            'picture' => $newFile,
            'variants' => ['Color: Blue', 'Color: Red'],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    $item->refresh();

    expect($item->name)->toBe('Updated Name');
    expect($item->picture)->not->toBeNull();
    Storage::disk('public')->assertExists($item->picture);
    expect($item->variants)->toHaveCount(2);
});

test('deleting an item deletes its variants and stored picture', function () {
    $file = UploadedFile::fake()->image('item.jpg');
    $path = $file->store('items', 'public');

    $item = Item::factory()->create([
        'item_category_id' => $this->category->id,
        'picture' => $path,
    ]);

    $item->variants()->create(['name' => 'Variant A']);

    actingAs($this->admin)
        ->delete(route('inventory-items.destroy', $item))
        ->assertRedirect();

    assertDatabaseMissing('items', ['id' => $item->id]);
    assertDatabaseEmpty('item_variants');
    Storage::disk('public')->assertMissing($path);
});

test('picture must be a valid image file', function () {
    $nonImageFile = UploadedFile::fake()->create('document.pdf', 500, 'application/pdf');

    actingAs($this->admin)
        ->post(route('inventory-items.store'), [
            'item_category_id' => $this->category->id,
            'name' => 'Invalid Item',
            'code' => 'ITM-INV-01',
            'unit' => 'pcs',
            'minimal_quantity' => 1,
            'picture' => $nonImageFile,
        ])
        ->assertSessionHasErrors('picture');
});

test('the item list filters by search, category and stock level and counts items', function () {
    $otherCategory = ItemCategory::factory()->create();
    $warehouse = Warehouse::factory()->create();

    $low = Item::factory()->create(['item_category_id' => $this->category->id, 'name' => 'Paper A4', 'minimal_quantity' => 50]);
    Inventory::factory()->create(['item_id' => $low->id, 'warehouse_id' => $warehouse->id, 'quantity' => 20]);

    $plenty = Item::factory()->create(['item_category_id' => $this->category->id, 'name' => 'Paper F4', 'minimal_quantity' => 10]);
    Inventory::factory()->create(['item_id' => $plenty->id, 'warehouse_id' => $warehouse->id, 'quantity' => 30]);

    Item::factory()->create(['item_category_id' => $otherCategory->id, 'name' => 'Paper clip', 'minimal_quantity' => 0]);

    actingAs($this->admin)
        ->get(route('inventory-items.index', ['search' => 'Paper', 'category' => $this->category->id, 'stock' => 'low']))
        ->assertInertia(fn ($page) => $page
            ->component('inventory/items/index')
            ->has('items.data', 1)
            ->where('items.data.0.name', 'Paper A4')
            ->where('items.data.0.stock_total', 20)
            ->where('summary.total', 3)
            ->where('summary.low_stock', 1)
            ->where('summary.out_of_stock', 1));

    actingAs($this->admin)
        ->get(route('inventory-items.index', ['stock' => 'out']))
        ->assertInertia(fn ($page) => $page
            ->has('items.data', 1)
            ->where('items.data.0.name', 'Paper clip'));
});

test('the item page shows stock per warehouse and recent procurement and request lines', function () {
    $item = Item::factory()->create(['item_category_id' => $this->category->id]);
    $item->variants()->create(['name' => 'Blue']);
    Inventory::factory()->create(['item_id' => $item->id, 'quantity' => 7]);
    Inventory::factory()->create(['item_id' => $item->id, 'quantity' => 5]);
    InventoryProcurementItem::factory()->create(['item_id' => $item->id, 'quantity' => 4]);
    InventoryRequestItem::factory()->create(['item_id' => $item->id, 'quantity' => 2]);

    actingAs($this->admin)
        ->get(route('inventory-items.show', $item))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('inventory/items/show')
            ->where('item.id', $item->id)
            ->where('stockTotal', 12)
            ->has('item.inventories', 2)
            ->has('item.variants', 1)
            ->has('procurementLines', 1)
            ->where('requestLines.0.quantity', 2));
});

test('an item that still has stock or transaction lines cannot be deleted', function () {
    $stocked = Item::factory()->create(['item_category_id' => $this->category->id]);
    Inventory::factory()->create(['item_id' => $stocked->id]);

    $requested = Item::factory()->create(['item_category_id' => $this->category->id]);
    InventoryRequestItem::factory()->create(['item_id' => $requested->id]);

    foreach ([$stocked, $requested] as $item) {
        actingAs($this->admin)
            ->from(route('inventory-items.show', $item))
            ->delete(route('inventory-items.destroy', $item))
            ->assertRedirect(route('inventory-items.show', $item));

        assertDatabaseHas('items', ['id' => $item->id]);
    }
});

test('removing every variant on edit clears them, and duplicate variant names are kept once', function () {
    $item = Item::factory()->create(['item_category_id' => $this->category->id, 'code' => 'ITM-VAR-01']);
    $item->variants()->create(['name' => 'Red']);

    $payload = [
        'item_category_id' => $this->category->id,
        'name' => $item->name,
        'code' => $item->code,
        'unit' => 'pcs',
        'minimal_quantity' => 0,
    ];

    actingAs($this->admin)
        ->put(route('inventory-items.update', $item), [...$payload, 'clear_variants' => true])
        ->assertSessionHasNoErrors();

    expect($item->variants()->count())->toBe(0);

    actingAs($this->admin)
        ->put(route('inventory-items.update', $item), [...$payload, 'variants' => ['Large', ' large ', 'Small']])
        ->assertSessionHasNoErrors();

    expect($item->variants()->pluck('name')->all())->toBe(['Large', 'Small']);
});

test('the stock overview filters by warehouse, category and low stock and summarises stock', function () {
    $main = Warehouse::factory()->create(['name' => 'Main']);
    $annex = Warehouse::factory()->create(['name' => 'Annex']);
    $otherCategory = ItemCategory::factory()->create();

    $toner = Item::factory()->create(['item_category_id' => $this->category->id, 'name' => 'Toner', 'minimal_quantity' => 10]);
    Inventory::factory()->create(['item_id' => $toner->id, 'warehouse_id' => $main->id, 'quantity' => 3]);
    Inventory::factory()->create(['item_id' => $toner->id, 'warehouse_id' => $annex->id, 'quantity' => 4]);

    $stapler = Item::factory()->create(['item_category_id' => $otherCategory->id, 'name' => 'Stapler', 'minimal_quantity' => 1]);
    Inventory::factory()->create(['item_id' => $stapler->id, 'warehouse_id' => $main->id, 'quantity' => 8]);

    actingAs($this->admin)
        ->get(route('inventory.stock', ['warehouse' => $main->id, 'stock' => 'low']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('inventory/stock/index')
            ->has('inventories.data', 1)
            ->where('inventories.data.0.item.name', 'Toner')
            ->where('inventories.data.0.quantity', 3)
            ->where('inventories.data.0.item_total', 7)
            ->where('summary.items_tracked', 2)
            ->where('summary.total_quantity', 15)
            ->where('summary.low_stock', 1)
            ->where('summary.warehouses', 2));

    actingAs($this->admin)
        ->get(route('inventory.stock', ['category' => $otherCategory->id, 'search' => 'stap']))
        ->assertInertia(fn ($page) => $page
            ->has('inventories.data', 1)
            ->where('inventories.data.0.item.name', 'Stapler'));
});

test('users without inventory.manage cannot open items or stock', function (string $route) {
    actingAs(User::factory()->create())
        ->get(route($route))
        ->assertForbidden();
})->with(['inventory-items.index', 'inventory.stock']);

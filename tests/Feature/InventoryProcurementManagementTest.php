<?php

use App\Models\Employee;
use App\Models\InventoryProcurement;
use App\Models\InventoryReceipt;
use App\Models\Item;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);

    foreach (['inventory.procurement', 'inventory.approval', 'inventory.receipt'] as $permission) {
        Permission::findOrCreate($permission, 'web');
    }
    app(PermissionRegistrar::class)->forgetCachedPermissions();

    $this->buyerEmployee = Employee::factory()->create();
    $this->buyer = User::find($this->buyerEmployee->id);
    $this->buyer->syncRoles([]);
    $this->buyer->givePermissionTo('inventory.procurement');

    $this->approverEmployee = Employee::factory()->create();
    $this->approver = User::find($this->approverEmployee->id);
    $this->approver->syncRoles([]);
    $this->approver->givePermissionTo('inventory.approval');

    $this->paper = Item::factory()->create(['name' => 'A4 Paper']);
    $this->toner = Item::factory()->create(['name' => 'Toner']);
});

/**
 * A procurement that has been submitted for approval, with one item line.
 */
function submittedProcurement(array $attributes = []): InventoryProcurement
{
    $procurement = InventoryProcurement::factory()->create(['status' => 'submitted', ...$attributes]);
    $procurement->inventoryProcurementItems()->create(['item_id' => Item::factory()->create()->id, 'quantity' => 3]);

    return $procurement;
}

test('users without an inventory permission cannot open procurements', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->get(route('inventory-procurements.index'))->assertForbidden();
    $this->actingAs($user)->get(route('inventory-procurements.show', submittedProcurement()))->assertForbidden();
});

test('the procurement list filters by search and status and counts by status', function () {
    $mine = InventoryProcurement::factory()->create(['title' => 'Lab paper restock', 'status' => 'submitted', 'created_by' => $this->buyerEmployee->id]);
    $mine->inventoryProcurementItems()->create(['item_id' => $this->paper->id, 'quantity' => 4]);
    InventoryProcurement::factory()->create(['title' => 'Lab chairs', 'status' => 'approved']);
    InventoryProcurement::factory()->create(['title' => 'Office toner', 'status' => 'submitted']);
    InventoryProcurement::factory()->create(['title' => 'Old draft', 'status' => 'draft']);

    $this->actingAs($this->buyer)
        ->get(route('inventory-procurements.index', ['search' => 'Lab', 'status' => 'submitted']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory/procurements/index')
            ->has('procurements.data', 1)
            ->where('procurements.data.0.title', 'Lab paper restock')
            ->where('procurements.data.0.created_by.name', $this->buyerEmployee->name)
            ->where('procurements.data.0.inventory_procurement_items_sum_quantity', 4)
            ->where('summary.total', 4)
            ->where('summary.submitted', 2)
            ->where('summary.approved', 1)
            ->where('summary.draft', 1)
            ->has('itemOptions', 2));

    $this->actingAs($this->buyer)
        ->get(route('inventory-procurements.index', ['search' => 'A4 Paper']))
        ->assertInertia(fn (Assert $page) => $page->has('procurements.data', 1));
});

test('old links to the create page open the form on the list', function () {
    $this->actingAs($this->buyer)
        ->get(route('inventory-procurements.create'))
        ->assertRedirect(route('inventory-procurements.index', ['create' => 1]));
});

test('a submitted procurement is filed for the signed-in employee with a yearly number', function () {
    $this->travelTo('2026-11-30 10:00');

    $this->actingAs($this->buyer)
        ->from(route('inventory-procurements.index'))
        ->post(route('inventory-procurements.store'), [
            'title' => 'Paper and toner',
            'status' => 'submitted',
            'items' => [
                ['item_id' => $this->paper->id, 'quantity' => 10],
                ['item_id' => $this->toner->id, 'quantity' => 2],
            ],
        ])
        ->assertRedirect(route('inventory-procurements.index'))
        ->assertInertiaFlash('toast.type', 'success');

    $procurement = InventoryProcurement::sole();

    expect($procurement->request_number)->toBe('PROC-2026-0001')
        ->and($procurement->status)->toBe('submitted')
        ->and($procurement->created_by)->toBe($this->buyerEmployee->id)
        ->and($procurement->inventoryProcurementItems()->pluck('item_name')->sort()->values()->all())->toBe(['A4 Paper', 'Toner']);
});

test('a procurement can be kept as a draft and needs distinct items', function () {
    $this->actingAs($this->buyer)
        ->post(route('inventory-procurements.store'), [
            'title' => 'Duplicate lines',
            'status' => 'submitted',
            'items' => [
                ['item_id' => $this->paper->id, 'quantity' => 1],
                ['item_id' => $this->paper->id, 'quantity' => 2],
            ],
        ])
        ->assertSessionHasErrors('items.1.item_id');

    $this->actingAs($this->buyer)
        ->post(route('inventory-procurements.store'), ['title' => 'Nothing', 'status' => 'draft', 'items' => []])
        ->assertSessionHasErrors('items');

    $this->actingAs($this->buyer)
        ->post(route('inventory-procurements.store'), [
            'title' => 'Draft order',
            'status' => 'draft',
            'items' => [['item_id' => $this->paper->id, 'quantity' => 1]],
        ])
        ->assertSessionHasNoErrors();

    expect(InventoryProcurement::sole()->status)->toBe('draft');
});

test('an account without an employee record must name who prepared the procurement', function () {
    $user = User::factory()->create();
    $user->givePermissionTo('inventory.procurement');
    $payload = ['title' => 'Paper', 'status' => 'submitted', 'items' => [['item_id' => $this->paper->id, 'quantity' => 1]]];

    $this->actingAs($user)
        ->post(route('inventory-procurements.store'), $payload)
        ->assertSessionHasErrors('created_by');

    $this->actingAs($user)
        ->post(route('inventory-procurements.store'), [...$payload, 'created_by' => $this->buyerEmployee->id])
        ->assertSessionHasNoErrors();

    expect(InventoryProcurement::sole()->created_by)->toBe($this->buyerEmployee->id);
});

test('approving a submitted procurement records the approving employee', function () {
    $procurement = submittedProcurement();

    $this->actingAs($this->approver)
        ->post(route('inventory-procurements.approve', $procurement), ['notes' => 'Within budget'])
        ->assertRedirect()
        ->assertInertiaFlash('toast.type', 'success');

    $procurement->refresh();

    expect($procurement->status)->toBe('approved')
        ->and($procurement->approved_at)->not->toBeNull()
        ->and($procurement->inventoryProcurementApprovals()->sole())
        ->approver_id->toBe($this->approverEmployee->id)
        ->status->toBe('approved')
        ->notes->toBe('Within budget');
});

test('only submitted procurements can be decided, and a rejection needs a reason', function () {
    $approved = submittedProcurement(['status' => 'approved']);

    $this->actingAs($this->approver)
        ->post(route('inventory-procurements.reject', $approved), ['notes' => 'Too late'])
        ->assertInertiaFlash('toast.type', 'error');

    expect($approved->refresh()->status)->toBe('approved')
        ->and($approved->inventoryProcurementApprovals()->count())->toBe(0);

    $submitted = submittedProcurement();

    $this->actingAs($this->approver)
        ->post(route('inventory-procurements.reject', $submitted), ['notes' => ''])
        ->assertSessionHasErrors('notes');

    $this->actingAs($this->buyer)
        ->post(route('inventory-procurements.approve', $submitted))
        ->assertForbidden();

    expect($submitted->refresh()->status)->toBe('submitted');
});

test('a submitted procurement can be edited, an approved one cannot', function () {
    $procurement = submittedProcurement(['created_by' => $this->buyerEmployee->id]);

    $this->actingAs($this->buyer)
        ->patch(route('inventory-procurements.update', $procurement), [
            'title' => 'Revised order',
            'status' => 'submitted',
            'items' => [['item_id' => $this->toner->id, 'quantity' => 5]],
        ])
        ->assertSessionHasNoErrors();

    $procurement->refresh();

    expect($procurement->title)->toBe('Revised order')
        ->and($procurement->inventoryProcurementItems()->sole())
        ->item_id->toBe($this->toner->id)
        ->quantity->toBe(5);

    $procurement->update(['status' => 'approved']);

    $this->actingAs($this->buyer)
        ->patch(route('inventory-procurements.update', $procurement), [
            'title' => 'Sneaky change',
            'status' => 'submitted',
            'items' => [['item_id' => $this->paper->id, 'quantity' => 1]],
        ])
        ->assertInertiaFlash('toast.type', 'error');

    expect($procurement->refresh()->title)->toBe('Revised order');
});

test('deleting a procurement removes its lines and decisions, but not once approved', function () {
    $procurement = submittedProcurement();
    $procurement->inventoryProcurementApprovals()->create([
        'approver_id' => $this->approverEmployee->id,
        'approver_id_id' => $this->approverEmployee->id,
        'level' => 1,
        'status' => 'rejected',
        'notes' => 'Earlier round',
        'approved_at' => now(),
    ]);

    $this->actingAs($this->buyer)
        ->delete(route('inventory-procurements.destroy', $procurement))
        ->assertRedirect(route('inventory-procurements.index'));

    $this->assertModelMissing($procurement);
    $this->assertDatabaseCount('inventory_procurement_items', 0);
    $this->assertDatabaseCount('inventory_procurement_approvals', 0);

    $approved = submittedProcurement(['status' => 'approved']);

    $this->actingAs($this->buyer)
        ->delete(route('inventory-procurements.destroy', $approved))
        ->assertInertiaFlash('toast.type', 'error');

    $this->assertModelExists($approved);
});

test('the procurement page shows who prepared it and what was received', function () {
    $receiver = User::factory()->create();
    $receiver->givePermissionTo('inventory.receipt');
    $procurement = submittedProcurement(['status' => 'approved', 'created_by' => $this->buyerEmployee->id]);
    InventoryReceipt::factory()->create(['inventory_procurement_id' => $procurement->id, 'receipt_number' => 'RCV-001']);

    $this->actingAs($receiver)
        ->get(route('inventory-procurements.show', $procurement))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory/procurements/show')
            ->where('procurement.created_by.name', $this->buyerEmployee->name)
            ->has('procurement.inventory_procurement_items', 1)
            ->where('procurement.inventory_receipts.0.receipt_number', 'RCV-001')
            ->has('procurement.inventory_receipts.0.warehouse.name'));
});

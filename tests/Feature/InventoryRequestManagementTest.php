<?php

use App\Models\Employee;
use App\Models\InventoryRequest;
use App\Models\Item;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\assertDatabaseHas;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    // Setup roles & permissions
    Permission::findOrCreate('inventory.request', 'web');
    Permission::findOrCreate('inventory.approval', 'web');
    $superAdminRole = Role::findOrCreate('super-admin', 'web');

    // Super Admin
    $this->adminEmployee = Employee::factory()->create();
    $this->admin = User::find($this->adminEmployee->id);
    $this->admin->assignRole($superAdminRole);

    // Requester
    $this->requesterEmployee = Employee::factory()->create();
    $this->requester = User::find($this->requesterEmployee->id);
    $this->requester->syncRoles([]);
    $this->requester->givePermissionTo('inventory.request');

    // Approver
    $this->approverEmployee = Employee::factory()->create();
    $this->approver = User::find($this->approverEmployee->id);
    $this->approver->syncRoles([]);
    $this->approver->givePermissionTo('inventory.approval');

    // Unauthorized user
    $this->unauthorizedEmployee = Employee::factory()->create();
    $this->unauthorizedUser = User::find($this->unauthorizedEmployee->id);
    $this->unauthorizedUser->syncRoles([]);

    // Sibling objects
    $this->employee = Employee::factory()->create();
    $this->item = Item::factory()->create();
});

test('unauthorized user cannot access inventory request routes', function () {
    actingAs($this->unauthorizedUser)
        ->get(route('inventory-requests.index'))
        ->assertForbidden();

    actingAs($this->unauthorizedUser)
        ->get(route('inventory-requests.create'))
        ->assertForbidden();

    actingAs($this->unauthorizedUser)
        ->post(route('inventory-requests.store'), [])
        ->assertForbidden();
});

test('requester can view requests list', function () {
    InventoryRequest::factory()->create([
        'employee_id' => $this->employee->id,
    ]);

    actingAs($this->requester)
        ->get(route('inventory-requests.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('inventory/requests/index')
            ->has('requests')
        );
});

test('requester can view create request form', function () {
    actingAs($this->requester)
        ->get(route('inventory-requests.create'))
        ->assertRedirect(route('inventory-requests.index', ['create' => 1]));

    actingAs($this->requester)
        ->get(route('inventory-requests.index', ['create' => 1]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('inventory/requests/index')
            ->has('itemOptions', 1)
            ->has('employeeOptions', 0)
            ->where('actingEmployeeId', $this->requesterEmployee->id)
        );
});

test('requester can submit a new request', function () {
    $response = actingAs($this->requester)
        ->from(route('inventory-requests.index'))
        ->post(route('inventory-requests.store'), [
            'employee_id' => $this->employee->id,
            'items' => [
                [
                    'item_id' => $this->item->id,
                    'quantity' => 5,
                ],
            ],
        ]);

    $response->assertRedirect(route('inventory-requests.index'));

    // A requester without inventory.approval always files for themselves.
    assertDatabaseHas('inventory_requests', [
        'employee_id' => $this->requesterEmployee->id,
        'status' => 'pending',
    ]);

    assertDatabaseHas('inventory_request_items', [
        'item_id' => $this->item->id,
        'quantity' => 5,
    ]);
});

test('requester can view request details', function () {
    $request = InventoryRequest::factory()->create([
        'employee_id' => $this->requesterEmployee->id,
    ]);

    actingAs($this->requester)
        ->get(route('inventory-requests.show', $request))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('inventory/requests/show')
            ->has('inventoryRequest')
        );
});

test('unauthorized user cannot approve request', function () {
    $request = InventoryRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'status' => 'pending',
    ]);

    actingAs($this->requester)
        ->post(route('inventory-requests.approve', $request), [
            'notes' => 'Approve comments',
        ])
        ->assertForbidden();
});

test('approver can approve request', function () {
    $request = InventoryRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'status' => 'pending',
    ]);

    $response = actingAs($this->approver)
        ->post(route('inventory-requests.approve', $request), [
            'notes' => 'Approve comments',
        ]);

    $response->assertRedirect();

    assertDatabaseHas('inventory_requests', [
        'id' => $request->id,
        'status' => 'approved',
    ]);

    assertDatabaseHas('inventory_request_approvals', [
        'inventory_request_id' => $request->id,
        'status' => 'approved',
        'notes' => 'Approve comments',
    ]);
});

test('approver can reject request', function () {
    $request = InventoryRequest::factory()->create([
        'employee_id' => $this->employee->id,
        'status' => 'pending',
    ]);

    $response = actingAs($this->approver)
        ->post(route('inventory-requests.reject', $request), [
            'notes' => 'Reject reason comments',
        ]);

    $response->assertRedirect();

    assertDatabaseHas('inventory_requests', [
        'id' => $request->id,
        'status' => 'rejected',
    ]);

    assertDatabaseHas('inventory_request_approvals', [
        'inventory_request_id' => $request->id,
        'status' => 'rejected',
        'notes' => 'Reject reason comments',
    ]);
});

test('requesters only see and open their own requests', function () {
    $own = InventoryRequest::factory()->create(['employee_id' => $this->requesterEmployee->id, 'status' => 'pending']);
    $others = InventoryRequest::factory()->create(['employee_id' => $this->employee->id, 'status' => 'pending']);

    actingAs($this->requester)
        ->get(route('inventory-requests.index'))
        ->assertInertia(fn ($page) => $page
            ->has('requests.data', 1)
            ->where('requests.data.0.id', $own->id)
            ->where('requests.data.0.employee.name', $this->requesterEmployee->name)
            ->where('summary.total', 1)
            ->where('seesAll', false));

    actingAs($this->requester)->get(route('inventory-requests.show', $others))->assertForbidden();

    actingAs($this->approver)
        ->get(route('inventory-requests.index', ['status' => 'pending']))
        ->assertInertia(fn ($page) => $page
            ->has('requests.data', 2)
            ->where('seesAll', true));
});

test('approvers can file a request on behalf of another employee', function () {
    actingAs($this->approver)
        ->post(route('inventory-requests.store'), [
            'employee_id' => $this->employee->id,
            'items' => [['item_id' => $this->item->id, 'quantity' => 2, 'specification' => 'Blue ink']],
        ])
        ->assertSessionHasNoErrors();

    $request = InventoryRequest::sole();

    expect($request->employee_id)->toBe($this->employee->id)
        ->and($request->approved_by_id)->toBeNull()
        ->and($request->inventoryRequestItems()->sole()->specification)->toBe('Blue ink');
});

test('approving records the approving employee, and only pending requests can be decided', function () {
    $request = InventoryRequest::factory()->create(['employee_id' => $this->employee->id, 'status' => 'pending']);

    actingAs($this->approver)->post(route('inventory-requests.approve', $request));

    expect($request->refresh())
        ->approved_by->toBe($this->approverEmployee->id)
        ->and($request->inventoryRequestApprovals()->sole()->approver_id)->toBe($this->approverEmployee->id);

    actingAs($this->approver)
        ->post(route('inventory-requests.reject', $request), ['notes' => 'Changed my mind'])
        ->assertInertiaFlash('toast.type', 'error');

    expect($request->refresh()->status)->toBe('approved')
        ->and($request->inventoryRequestApprovals()->count())->toBe(1);
});

test('requesters can change or withdraw their own pending request only', function () {
    $own = InventoryRequest::factory()->create(['employee_id' => $this->requesterEmployee->id, 'status' => 'pending']);
    $own->inventoryRequestItems()->create(['item_id' => $this->item->id, 'quantity' => 1]);
    $others = InventoryRequest::factory()->create(['employee_id' => $this->employee->id, 'status' => 'pending']);
    $payload = ['items' => [['item_id' => $this->item->id, 'quantity' => 7]]];

    actingAs($this->requester)->patch(route('inventory-requests.update', $own), $payload)->assertSessionHasNoErrors();
    expect($own->inventoryRequestItems()->sole()->quantity)->toBe(7);

    actingAs($this->requester)->patch(route('inventory-requests.update', $others), $payload)->assertForbidden();

    $own->update(['status' => 'approved']);
    actingAs($this->requester)
        ->delete(route('inventory-requests.destroy', $own))
        ->assertInertiaFlash('toast.type', 'error');
    $this->assertModelExists($own);

    $own->update(['status' => 'pending']);
    actingAs($this->requester)
        ->delete(route('inventory-requests.destroy', $own))
        ->assertRedirect(route('inventory-requests.index'));
    $this->assertModelMissing($own);
    $this->assertDatabaseMissing('inventory_request_items', ['inventory_request_id' => $own->id]);
});

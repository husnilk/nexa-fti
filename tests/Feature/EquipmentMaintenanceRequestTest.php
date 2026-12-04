<?php

use App\Models\Employee;
use App\Models\Equipment;
use App\Models\EquipmentMaintenanceRequest;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);

    foreach (['equipment.view', 'equipment.manage', 'maintenance.view', 'maintenance.manage'] as $permission) {
        Permission::findOrCreate($permission, 'web');
    }
    app(PermissionRegistrar::class)->forgetCachedPermissions();

    $this->reporterEmployee = Employee::factory()->create(['name' => 'Rina Reporter']);
    $this->reporter = User::find($this->reporterEmployee->id);
    $this->reporter->syncRoles([]);
    $this->reporter->givePermissionTo('equipment.view');

    $this->technicianEmployee = Employee::factory()->create();
    $this->technician = User::find($this->technicianEmployee->id);
    $this->technician->syncRoles([]);
    $this->technician->givePermissionTo('maintenance.manage');

    $this->equipment = Equipment::factory()->create(['equipment_number' => 'EQ-0001', 'status' => 'available']);
});

/**
 * A maintenance request reported by the given employee.
 */
function maintenanceRequestFor(Employee $reporter, array $attributes = []): EquipmentMaintenanceRequest
{
    return EquipmentMaintenanceRequest::factory()->create([
        'reported_by' => $reporter->id,
        'reported_by_id' => $reporter->id,
        ...$attributes,
    ]);
}

test('users without an equipment or maintenance permission cannot open maintenance requests', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('equipment-maintenance-requests.index'))
        ->assertForbidden();
});

test('someone who only views equipment can report a problem with a photo', function () {
    Storage::fake('public');

    $this->actingAs($this->reporter)
        ->from(route('equipment-maintenance-requests.index'))
        ->post(route('equipment-maintenance-requests.store'), [
            'equipment_id' => $this->equipment->id,
            'problem_description' => 'The screen flickers.',
            'priority' => 'high',
            'photo' => UploadedFile::fake()->image('screen.jpg'),
        ])
        ->assertRedirect(route('equipment-maintenance-requests.index'))
        ->assertSessionHasNoErrors();

    $maintenanceRequest = EquipmentMaintenanceRequest::sole();

    expect($maintenanceRequest->status)->toBe('open')
        ->and($maintenanceRequest->priority)->toBe('high')
        ->and($maintenanceRequest->reported_by)->toBe($this->reporterEmployee->id)
        ->and($maintenanceRequest->reported_by_id)->toBe($this->reporterEmployee->id);

    Storage::disk('public')->assertExists($maintenanceRequest->photo);
});

test('an account without an employee record cannot report a problem', function () {
    $user = User::factory()->create();
    $user->givePermissionTo('equipment.view');

    $this->actingAs($user)
        ->post(route('equipment-maintenance-requests.store'), [
            'equipment_id' => $this->equipment->id,
            'problem_description' => 'The screen flickers.',
            'priority' => 'low',
        ])
        ->assertSessionHasErrors('equipment_id');

    expect(EquipmentMaintenanceRequest::count())->toBe(0);
});

test('reporters see only their own requests while maintenance staff see and filter all of them', function () {
    $other = Employee::factory()->create();
    maintenanceRequestFor($this->reporterEmployee, ['problem_description' => 'Fan is noisy', 'status' => 'open', 'priority' => 'low']);
    maintenanceRequestFor($other, ['problem_description' => 'Fan is broken', 'status' => 'in_progress', 'priority' => 'high']);
    maintenanceRequestFor($other, ['problem_description' => 'Lens scratched', 'status' => 'in_progress', 'priority' => 'high']);
    maintenanceRequestFor($other, ['problem_description' => 'Fan wobbles', 'status' => 'closed', 'priority' => 'high']);

    $this->actingAs($this->reporter)
        ->get(route('equipment-maintenance-requests.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/maintenance-requests/index')
            ->has('requests.data', 1)
            ->where('requests.data.0.problem_description', 'Fan is noisy')
            ->where('requests.data.0.can.update', true)
            ->where('summary.open', 1)
            ->where('summary.in_progress', 0)
            ->where('canSeeAll', false));

    $this->actingAs($this->technician)
        ->get(route('equipment-maintenance-requests.index', ['search' => 'Fan', 'status' => 'in_progress', 'priority' => 'high']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('requests.data', 1)
            ->where('requests.data.0.problem_description', 'Fan is broken')
            ->where('summary.open', 1)
            ->where('summary.in_progress', 2)
            ->where('summary.closed', 1)
            ->where('canSeeAll', true));
});

test('a reporter cannot open someone else\'s request', function () {
    $request = maintenanceRequestFor(Employee::factory()->create());

    $this->actingAs($this->reporter)
        ->get(route('equipment-maintenance-requests.show', $request))
        ->assertForbidden();
});

test('a request moves from open to closed as it is started, worked on and verified', function () {
    $request = maintenanceRequestFor($this->reporterEmployee, ['equipment_id' => $this->equipment->id]);

    $this->actingAs($this->technician)
        ->post(route('equipment-maintenance-requests.respond', $request), ['status' => 'in_progress', 'estimated_cost' => 150000])
        ->assertSessionHasNoErrors();

    expect($request->refresh()->status)->toBe('in_progress')
        ->and((float) $request->estimated_cost)->toBe(150000.0);

    $this->actingAs($this->technician)
        ->post(route('equipment-maintenance-requests.add-activity', $request), ['description' => 'Ordered a part', 'status' => 'in_progress', 'cost' => 100000]);
    $this->actingAs($this->technician)
        ->post(route('equipment-maintenance-requests.add-activity', $request), ['description' => 'Replaced the part', 'status' => 'resolved', 'cost' => 25000])
        ->assertSessionHasNoErrors();

    expect($request->refresh()->status)->toBe('resolved')
        ->and((float) $request->actual_cost)->toBe(125000.0)
        ->and($request->equipmentMaintenanceActivities()->count())->toBe(2);

    $this->actingAs($this->technician)
        ->post(route('equipment-maintenance-requests.verify', $request))
        ->assertForbidden();

    $this->actingAs($this->reporter)
        ->post(route('equipment-maintenance-requests.verify', $request))
        ->assertSessionHasNoErrors();

    expect($request->refresh()->status)->toBe('closed');

    $this->actingAs($this->reporter)
        ->get(route('equipment-maintenance-requests.show', $request))
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/maintenance-requests/show')
            ->has('maintenanceRequest.equipment_maintenance_activities', 2)
            ->where('maintenanceRequest.reported_by_employee.name', 'Rina Reporter')
            ->where('can.verify', false));
});

test('rejecting a request needs a reason and only open requests can be responded to', function () {
    $request = maintenanceRequestFor($this->reporterEmployee);

    $this->actingAs($this->technician)
        ->post(route('equipment-maintenance-requests.respond', $request), ['status' => 'rejected'])
        ->assertSessionHasErrors('notes');

    $this->actingAs($this->technician)
        ->post(route('equipment-maintenance-requests.respond', $request), ['status' => 'rejected', 'notes' => 'Not our equipment'])
        ->assertSessionHasNoErrors();

    expect($request->refresh()->status)->toBe('rejected')
        ->and($request->notes)->toBe('Not our equipment');

    $this->actingAs($this->technician)
        ->post(route('equipment-maintenance-requests.respond', $request), ['status' => 'in_progress']);
    $this->actingAs($this->technician)
        ->post(route('equipment-maintenance-requests.add-activity', $request), ['description' => 'Tried anyway', 'status' => 'resolved']);

    expect($request->refresh()->status)->toBe('rejected')
        ->and($request->equipmentMaintenanceActivities()->count())->toBe(0);
});

test('reporters cannot respond to or log work on requests', function () {
    $request = maintenanceRequestFor($this->reporterEmployee);

    $this->actingAs($this->reporter)
        ->post(route('equipment-maintenance-requests.respond', $request), ['status' => 'in_progress'])
        ->assertForbidden();

    $this->actingAs($this->reporter)
        ->post(route('equipment-maintenance-requests.add-activity', $request), ['description' => 'Fixed it myself', 'status' => 'resolved'])
        ->assertForbidden();
});

test('a reporter can change or delete a request only while it is open', function () {
    $open = maintenanceRequestFor($this->reporterEmployee, ['priority' => 'low']);
    $started = maintenanceRequestFor($this->reporterEmployee, ['status' => 'in_progress']);
    $payload = ['equipment_id' => $this->equipment->id, 'problem_description' => 'Now it will not start', 'priority' => 'high'];

    $this->actingAs($this->reporter)
        ->put(route('equipment-maintenance-requests.update', $open), $payload)
        ->assertSessionHasNoErrors();

    expect($open->refresh()->problem_description)->toBe('Now it will not start')
        ->and($open->priority)->toBe('high')
        ->and($open->status)->toBe('open');

    $this->actingAs($this->reporter)
        ->put(route('equipment-maintenance-requests.update', $started), $payload)
        ->assertForbidden();
    $this->actingAs($this->reporter)
        ->delete(route('equipment-maintenance-requests.destroy', $started))
        ->assertForbidden();

    $this->actingAs($this->reporter)
        ->delete(route('equipment-maintenance-requests.destroy', $open))
        ->assertRedirect(route('equipment-maintenance-requests.index'));

    expect(EquipmentMaintenanceRequest::pluck('id')->all())->toBe([$started->id]);
});

test('deleting a request removes its work log and photo', function () {
    Storage::fake('public');
    $photo = UploadedFile::fake()->image('issue.jpg')->store('equipment-maintenance', 'public');
    $request = maintenanceRequestFor($this->reporterEmployee, ['status' => 'in_progress', 'photo' => $photo]);
    $request->equipmentMaintenanceActivities()->create([
        'description' => 'Opened the case',
        'activity_date' => now(),
        'status' => 'in_progress',
        'cost' => 0,
    ]);

    $this->actingAs($this->technician)
        ->delete(route('equipment-maintenance-requests.destroy', $request))
        ->assertRedirect(route('equipment-maintenance-requests.index'));

    $this->assertDatabaseCount('equipment_maintenance_requests', 0);
    $this->assertDatabaseCount('equipment_maintenance_activities', 0);
    Storage::disk('public')->assertMissing($photo);
});

<?php

use App\Models\Organization;
use App\Models\OrganizationPosition;
use App\Models\OrganizationType;
use App\Models\Permission;
use App\Models\Position;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    $this->orgView = Permission::findOrCreate('organization.view');
    $this->orgManage = Permission::findOrCreate('organization.manage');

    $this->viewer = User::factory()->create();
    $this->viewer->givePermissionTo($this->orgView);

    $this->manager = User::factory()->create();
    $this->manager->givePermissionTo($this->orgManage);

    $this->organizationType = OrganizationType::firstOrCreate(
        ['name' => 'Lainnya'],
        ['level' => 4],
    );

    $this->organization = Organization::create([
        'organization_type_id' => $this->organizationType->id,
        'name' => 'Detail Organization',
        'code' => 'DETAIL-ORG',
        'is_active' => true,
    ]);

    $this->position = Position::factory()->create([
        'name' => 'Head of Unit',
        'grade' => 9,
        'job_value' => 350,
        'cg' => 4,
        'is_active' => 1,
    ]);
});

test('authorized user can add position to organization', function () {
    actingAs($this->manager)
        ->postJson(route('organization-positions.store'), [
            'organization_id' => $this->organization->id,
            'position_id' => $this->position->id,
            'grade' => 10,
            'job_value' => 400,
            'cg' => 5,
            'is_active' => true,
        ])
        ->assertRedirect(route('organizations.show', $this->organization));

    $this->assertDatabaseHas('organization_positions', [
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
        'grade' => 10,
        'job_value' => 400,
        'cg' => 5,
        'is_active' => 1,
    ]);
});

test('authorized user can update position in organization', function () {
    $organizationPosition = OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
        'grade' => 9,
        'job_value' => 350,
        'cg' => 4,
        'is_active' => true,
    ]);

    actingAs($this->manager)
        ->patchJson(route('organization-positions.update', $organizationPosition), [
            'organization_id' => $this->organization->id,
            'position_id' => $this->position->id,
            'grade' => 11,
            'job_value' => 450,
            'cg' => 6,
            'is_active' => false,
        ])
        ->assertRedirect(route('organizations.show', $this->organization));

    $this->assertDatabaseHas('organization_positions', [
        'id' => $organizationPosition->id,
        'grade' => 11,
        'job_value' => 450,
        'cg' => 6,
        'is_active' => 0,
    ]);
});

test('authorized user can remove position from organization', function () {
    $organizationPosition = OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
        'grade' => 9,
        'job_value' => 350,
        'cg' => 4,
        'is_active' => true,
    ]);

    actingAs($this->manager)
        ->deleteJson(route('organization-positions.destroy', $organizationPosition))
        ->assertRedirect(route('organizations.show', $this->organization));

    $this->assertDatabaseMissing('organization_positions', [
        'id' => $organizationPosition->id,
    ]);
});

test('user without organization manage permission cannot manage positions in organization', function () {
    actingAs($this->viewer)
        ->postJson(route('organization-positions.store'), [
            'organization_id' => $this->organization->id,
            'position_id' => $this->position->id,
            'grade' => 10,
            'job_value' => 400,
            'cg' => 5,
            'is_active' => true,
        ])
        ->assertForbidden();
});

test('organization detail includes assigned positions and available positions', function () {
    OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
        'grade' => 9,
        'job_value' => 350,
        'cg' => 4,
        'is_active' => true,
    ]);

    actingAs($this->viewer)
        ->get(route('organizations.show', $this->organization))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organizations/show')
            ->where('organization.organization_positions.0.position.name', 'Head of Unit')
            ->where('organization.organization_positions.0.grade', 9)
            ->where('availablePositions.0.name', 'Head of Unit')
        );
});

test('viewer can see the organization position list', function () {
    OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
        'grade' => 9,
        'job_value' => 350,
        'cg' => 4,
        'is_active' => true,
    ]);

    actingAs($this->viewer)
        ->get(route('organization-positions.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization-positions/index')
            ->has('organizationPositions', 1)
            ->where('organizationPositions.0.position.name', 'Head of Unit')
            ->where('organizationPositions.0.organization.code', 'DETAIL-ORG')
            ->where('positions.0.name', 'Head of Unit')
            ->where('organizations.0.name', 'Detail Organization')
        );
});

test('organization position list can be searched and filtered by organization', function () {
    $otherOrganization = Organization::create([
        'organization_type_id' => $this->organizationType->id,
        'name' => 'Finance Office',
        'code' => 'FIN',
        'is_active' => true,
    ]);

    OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
    ]);
    OrganizationPosition::create([
        'organization_id' => $otherOrganization->id,
        'position_id' => $this->position->id,
    ]);

    actingAs($this->viewer)
        ->get(route('organization-positions.index', ['search' => 'FIN']))
        ->assertInertia(fn ($page) => $page
            ->has('organizationPositions', 1)
            ->where('organizationPositions.0.organization.name', 'Finance Office')
            ->where('filters.search', 'FIN')
        );

    actingAs($this->viewer)
        ->get(route('organization-positions.index', ['organization_id' => $this->organization->id]))
        ->assertInertia(fn ($page) => $page
            ->has('organizationPositions', 1)
            ->where('organizationPositions.0.organization.name', 'Detail Organization')
        );
});

test('viewer can see organization position detail', function () {
    $organizationPosition = OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
        'grade' => 10,
        'job_value' => 400,
        'cg' => 5,
        'is_active' => true,
    ]);
    $sibling = OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => Position::factory()->create(['name' => 'Secretary'])->id,
    ]);

    actingAs($this->viewer)
        ->get(route('organization-positions.show', $organizationPosition))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization-positions/show')
            ->where('organizationPosition.id', $organizationPosition->id)
            ->where('organizationPosition.grade', 10)
            ->where('organizationPosition.position.name', 'Head of Unit')
            ->where('organizationPosition.position.grade', 9)
            ->where('organizationPosition.organization.organization_type.name', 'Lainnya')
            ->has('siblingPositions', 1)
            ->where('siblingPositions.0.id', $sibling->id)
            ->where('siblingPositions.0.position.name', 'Secretary')
        );
});

test('user without organization view permission cannot see organization positions', function () {
    $organizationPosition = OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
    ]);

    actingAs(User::factory()->create())
        ->get(route('organization-positions.index'))
        ->assertForbidden();

    actingAs(User::factory()->create())
        ->get(route('organization-positions.show', $organizationPosition))
        ->assertForbidden();
});

test('updating from the list redirects back to the list', function () {
    $organizationPosition = OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
    ]);

    actingAs($this->manager)
        ->from(route('organization-positions.index'))
        ->patch(route('organization-positions.update', $organizationPosition), [
            'organization_id' => $this->organization->id,
            'position_id' => $this->position->id,
            'grade' => 12,
            'job_value' => 500,
            'cg' => 7,
            'is_active' => true,
        ])
        ->assertRedirect(route('organization-positions.index'));

    expect($organizationPosition->refresh()->grade)->toBe(12);
});

test('deleting from the detail page redirects to the list', function () {
    $organizationPosition = OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
    ]);

    actingAs($this->manager)
        ->from(route('organization-positions.show', $organizationPosition))
        ->delete(route('organization-positions.destroy', $organizationPosition))
        ->assertRedirect(route('organization-positions.index'));

    $this->assertDatabaseMissing('organization_positions', ['id' => $organizationPosition->id]);
});

test('a position cannot be assigned twice to the same organization', function () {
    OrganizationPosition::create([
        'organization_id' => $this->organization->id,
        'position_id' => $this->position->id,
    ]);

    actingAs($this->manager)
        ->from(route('organization-positions.index'))
        ->post(route('organization-positions.store'), [
            'organization_id' => $this->organization->id,
            'position_id' => $this->position->id,
            'grade' => 10,
            'job_value' => 400,
            'cg' => 5,
            'is_active' => true,
        ])
        ->assertRedirect(route('organization-positions.index'))
        ->assertSessionHasErrors('position_id');

    expect(OrganizationPosition::count())->toBe(1);
});

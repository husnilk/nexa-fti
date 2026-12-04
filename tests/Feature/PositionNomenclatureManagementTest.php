<?php

use App\Models\NomenclatureClassificationHistory;
use App\Models\PositionNomenclature;
use App\Models\PositionNomenclatureClassification;
use App\Models\PositionNomenclatureResponsibility;
use App\Models\Role;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);

    $this->admin = User::factory()->create();
    $this->admin->assignRole(Role::findOrCreate('super-admin'));
});

test('authorized user can view nomenclature list', function () {
    actingAs($this->admin)
        ->get(route('position-nomenclatures.index'))
        ->assertOk();
});

test('authorized user can create nomenclature', function () {
    actingAs($this->admin)
        ->from(route('position-nomenclatures.index'))
        ->postJson(route('position-nomenclatures.store'), [
            'name' => 'Expert Architect',
            'grade' => 15,
            'qualification' => 'PhD',
        ])
        ->assertRedirect(route('position-nomenclatures.index'));

    $this->assertDatabaseHas('position_nomenclatures', [
        'name' => 'Expert Architect',
        'grade' => 15,
    ]);
});

test('authorized user can update nomenclature', function () {
    $nom = PositionNomenclature::create(['name' => 'Junior', 'grade' => 5]);

    actingAs($this->admin)
        ->from(route('position-nomenclatures.index'))
        ->patchJson(route('position-nomenclatures.update', $nom), [
            'name' => 'Senior',
            'grade' => 12,
        ])
        ->assertRedirect(route('position-nomenclatures.index'));

    $this->assertDatabaseHas('position_nomenclatures', [
        'id' => $nom->id,
        'name' => 'Senior',
        'grade' => 12,
    ]);
});

test('authorized user can search nomenclatures', function () {
    PositionNomenclature::create(['name' => 'Searchable Job', 'grade' => 1]);
    PositionNomenclature::create(['name' => 'Hidden Job', 'grade' => 1]);

    actingAs($this->admin)
        ->get(route('position-nomenclatures.index', ['search' => 'Searchable']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('nomenclatures', 1)
            ->where('nomenclatures.0.name', 'Searchable Job')
        );
});

test('authorized user can manage nomenclature responsibilities', function () {
    $nom = PositionNomenclature::create(['name' => 'Dev', 'grade' => 10]);

    // Create
    actingAs($this->admin)
        ->postJson(route('position-nomenclature-responsibilities.store'), [
            'position_nomenclature_id' => $nom->id,
            'name' => 'Write Code',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('position_nomenclature_responsibilities', [
        'position_nomenclature_id' => $nom->id,
        'name' => 'Write Code',
    ]);

    $resp = PositionNomenclatureResponsibility::first();

    // Update
    actingAs($this->admin)
        ->patchJson(route('position-nomenclature-responsibilities.update', $resp), [
            'name' => 'Review Code',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('position_nomenclature_responsibilities', [
        'id' => $resp->id,
        'name' => 'Review Code',
    ]);

    // Delete
    actingAs($this->admin)
        ->deleteJson(route('position-nomenclature-responsibilities.destroy', $resp))
        ->assertRedirect();

    $this->assertDatabaseMissing('position_nomenclature_responsibilities', [
        'id' => $resp->id,
    ]);
});

test('authorized user can manage nomenclature classifications', function () {
    $nom = PositionNomenclature::create(['name' => 'Manager', 'grade' => 12]);

    // Create
    actingAs($this->admin)
        ->postJson(route('position-nomenclature-classifications.store'), [
            'position_nomenclature_id' => $nom->id,
            'name' => 'Technical',
            'description' => 'For tech roles',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('position_nomenclature_classifications', [
        'position_nomenclature_id' => $nom->id,
        'name' => 'Technical',
    ]);

    $class = PositionNomenclatureClassification::first();

    // Update
    actingAs($this->admin)
        ->patchJson(route('position-nomenclature-classifications.update', $class), [
            'name' => 'Managerial',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('position_nomenclature_classifications', [
        'id' => $class->id,
        'name' => 'Managerial',
    ]);

    // Delete
    actingAs($this->admin)
        ->deleteJson(route('position-nomenclature-classifications.destroy', $class))
        ->assertRedirect();

    $this->assertDatabaseMissing('position_nomenclature_classifications', [
        'id' => $class->id,
    ]);
});

/**
 * Record a staff classification history against the given classification.
 */
function recordClassificationHistory(PositionNomenclatureClassification $classification): void
{
    NomenclatureClassificationHistory::create([
        'staff_id' => Staff::factory()->create()->id,
        'nomenclature_classification_id' => $classification->id,
        'start_date' => '2024-01-01',
        'decree_number' => 'SK/001/2024',
        'decree_date' => '2024-01-01',
        'decree_signer' => 'Dean',
    ]);
}

test('nomenclature list shows duty, classification and staff history counts', function () {
    $used = PositionNomenclature::create(['name' => 'Laboratory Assistant', 'grade' => 7]);
    $used->responsibilities()->create(['name' => 'Prepare lab equipment']);
    $classification = $used->classifications()->create(['name' => 'Technical']);
    $used->classifications()->create(['name' => 'Administrative']);
    recordClassificationHistory($classification);

    PositionNomenclature::create(['name' => 'Archivist', 'grade' => 5]);

    actingAs($this->admin)
        ->get(route('position-nomenclatures.index'))
        ->assertInertia(fn ($page) => $page
            ->component('position-nomenclatures/index')
            ->has('nomenclatures', 2)
            ->where('nomenclatures.0.name', 'Laboratory Assistant')
            ->where('nomenclatures.0.responsibilities_count', 1)
            ->where('nomenclatures.0.classifications_count', 2)
            ->where('nomenclatures.0.histories_count', 1)
            ->where('nomenclatures.1.histories_count', 0)
        );
});

test('a nomenclature whose classification is recorded in staff histories cannot be deleted', function () {
    $nom = PositionNomenclature::create(['name' => 'Librarian', 'grade' => 8]);
    recordClassificationHistory($nom->classifications()->create(['name' => 'Technical']));

    actingAs($this->admin)
        ->from(route('position-nomenclatures.show', $nom))
        ->delete(route('position-nomenclatures.destroy', $nom))
        ->assertRedirect(route('position-nomenclatures.show', $nom));

    $this->assertModelExists($nom);
    expect($nom->classifications()->count())->toBe(1);
});

test('an unused nomenclature is deleted with its duties and classifications', function () {
    $nom = PositionNomenclature::create(['name' => 'Courier', 'grade' => 3]);
    $nom->responsibilities()->create(['name' => 'Deliver letters']);
    $nom->classifications()->create(['name' => 'General']);

    actingAs($this->admin)
        ->delete(route('position-nomenclatures.destroy', $nom))
        ->assertRedirect(route('position-nomenclatures.index'));

    $this->assertModelMissing($nom);
    expect(PositionNomenclatureClassification::count())->toBe(0)
        ->and(PositionNomenclatureResponsibility::count())->toBe(0);
});

test('a classification recorded in staff histories cannot be deleted', function () {
    $nom = PositionNomenclature::create(['name' => 'Technician', 'grade' => 6]);
    $classification = $nom->classifications()->create(['name' => 'Technical']);
    recordClassificationHistory($classification);

    actingAs($this->admin)
        ->from(route('position-nomenclatures.show', $nom))
        ->delete(route('position-nomenclature-classifications.destroy', $classification))
        ->assertRedirect(route('position-nomenclatures.show', $nom));

    $this->assertModelExists($classification);
});

test('the nomenclature detail shows how many staff histories use each classification', function () {
    $nom = PositionNomenclature::create(['name' => 'Analyst', 'grade' => 9]);
    recordClassificationHistory($nom->classifications()->create(['name' => 'Technical']));

    actingAs($this->admin)
        ->get(route('position-nomenclatures.show', $nom))
        ->assertInertia(fn ($page) => $page
            ->component('position-nomenclatures/show')
            ->where('nomenclature.classifications.0.histories_count', 1)
        );
});

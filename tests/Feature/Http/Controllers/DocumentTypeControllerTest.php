<?php

use App\Models\Document;
use App\Models\DocumentType;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    Permission::findOrCreate('document.view', 'web');
    Permission::findOrCreate('document.manage', 'web');
    $this->user->givePermissionTo(['document.view', 'document.manage']);
});

test('index displays document types for authorized user', function () {
    $documentTypes = DocumentType::factory()->count(3)->create();

    $response = $this->actingAs($this->user)
        ->get(route('document-types.index'));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('document-types/index')
        ->has('documentTypes', 3)
    );
});

test('store saves document type and redirects', function () {
    $name = fake()->name();
    $description = fake()->sentence();

    $response = $this->actingAs($this->user)
        ->from(route('document-types.index'))
        ->post(route('document-types.store'), [
            'name' => $name,
            'description' => $description,
        ]);

    $response->assertRedirect(route('document-types.index'));
    $this->assertDatabaseHas('document_types', [
        'name' => $name,
        'description' => $description,
    ]);
});

test('update modifies document type and redirects', function () {
    $documentType = DocumentType::factory()->create();
    $newName = fake()->name();
    $newDescription = fake()->sentence();

    $response = $this->actingAs($this->user)
        ->from(route('document-types.index'))
        ->put(route('document-types.update', $documentType), [
            'name' => $newName,
            'description' => $newDescription,
        ]);

    $response->assertRedirect(route('document-types.index'));
    $this->assertDatabaseHas('document_types', [
        'id' => $documentType->id,
        'name' => $newName,
        'description' => $newDescription,
    ]);
});

test('destroy deletes document type and redirects', function () {
    $documentType = DocumentType::factory()->create();

    $response = $this->actingAs($this->user)
        ->delete(route('document-types.destroy', $documentType));

    $response->assertRedirect(route('document-types.index'));
    $this->assertModelMissing($documentType);
});

test('a document type used by documents cannot be deleted', function () {
    $documentType = DocumentType::factory()->create();
    Document::factory()->create(['document_type_id' => $documentType->id]);

    $this->actingAs($this->user)
        ->get(route('document-types.index'))
        ->assertInertia(fn ($page) => $page->where('documentTypes.0.documents_count', 1));

    $this->actingAs($this->user)
        ->delete(route('document-types.destroy', $documentType))
        ->assertRedirect(route('document-types.index'));

    $this->assertModelExists($documentType);
});

test('guest cannot manage document types', function () {
    $documentType = DocumentType::factory()->create();

    $this->get(route('document-types.index'))->assertRedirect('/login');
    $this->post(route('document-types.store'), ['name' => 'Test'])->assertRedirect('/login');
    $this->delete(route('document-types.destroy', $documentType))->assertRedirect('/login');
});

test('unauthorized user cannot manage document types', function () {
    $unauthorizedUser = User::factory()->create();
    $documentType = DocumentType::factory()->create();

    $this->actingAs($unauthorizedUser)->get(route('document-types.index'))->assertStatus(403);
    $this->actingAs($unauthorizedUser)->post(route('document-types.store'), ['name' => 'Test'])->assertStatus(403);
    $this->actingAs($unauthorizedUser)->delete(route('document-types.destroy', $documentType))->assertStatus(403);
});

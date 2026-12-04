<?php

use App\Models\Permission;
use App\Models\Publication;
use App\Models\Research;
use App\Models\ResearchMember;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    $this->user = User::factory()->create();

    // Create research permissions
    Permission::findOrCreate('research.view', 'web');
    Permission::findOrCreate('research.manage', 'web');
    Permission::findOrCreate('research.manage', 'web');
    Permission::findOrCreate('research.manage', 'web');
});

test('user without research permission cannot view research index', function () {
    $this->actingAs($this->user)
        ->get(route('research.index'))
        ->assertForbidden();
});

test('user with research permission can view research index', function () {
    $this->user->givePermissionTo('research.view');

    $this->actingAs($this->user)
        ->get(route('research.index'))
        ->assertSuccessful();
});

test('user can create research', function () {
    $this->user->givePermissionTo('research.manage');

    $this->actingAs($this->user)
        ->from(route('research.index'))
        ->postJson(route('research.store'), [
            'title' => 'New Research Project',
            'start_date' => now()->toDateString(),
            'status' => 'proposed',
        ])
        ->assertRedirect(route('research.index'));

    $this->assertDatabaseHas('research', [
        'title' => 'New Research Project',
    ]);
});

test('user can add member to research', function () {
    $this->user->givePermissionTo('research.manage');
    $research = Research::factory()->create();
    $memberUser = User::factory()->create();

    $this->actingAs($this->user)
        ->postJson(route('research-members.store'), [
            'research_id' => $research->id,
            'user_id' => $memberUser->id,
            'role' => 'Researcher',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('research_members', [
        'research_id' => $research->id,
        'user_id' => $memberUser->id,
        'role' => 'Researcher',
    ]);
});

test('research index filters by search and status and counts every project by status', function () {
    $this->user->givePermissionTo('research.view');
    Research::factory()->create(['title' => 'Deep Learning for Batik', 'status' => 'ongoing']);
    Research::factory()->create(['title' => 'Deep Learning for Songket', 'status' => 'completed']);
    Research::factory()->create(['title' => 'Village Broadband', 'status' => 'ongoing']);

    $this->actingAs($this->user)
        ->get(route('research.index', ['search' => 'deep learning', 'status' => 'ongoing']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('research/index')
            ->has('research.data', 1)
            ->where('research.data.0.title', 'Deep Learning for Batik')
            ->where('summary.total', 3)
            ->where('summary.ongoing', 2)
            ->where('summary.completed', 1));
});

test('research end date cannot be before its start date', function () {
    $this->user->givePermissionTo('research.manage');

    $this->actingAs($this->user)
        ->post(route('research.store'), [
            'title' => 'Backwards Project',
            'start_date' => '2026-05-01',
            'end_date' => '2026-04-01',
            'status' => 'proposed',
        ])
        ->assertSessionHasErrors('end_date');

    $this->assertDatabaseMissing('research', ['title' => 'Backwards Project']);
});

test('research with publications cannot be deleted', function () {
    $this->user->givePermissionTo('research.manage');
    $research = Research::factory()->create();
    Publication::factory()->create(['research_id' => $research->id]);

    $this->actingAs($this->user)
        ->from(route('research.show', $research))
        ->delete(route('research.destroy', $research))
        ->assertRedirect(route('research.show', $research));

    $this->assertModelExists($research);
});

test('research without publications is deleted with its members', function () {
    $this->user->givePermissionTo('research.manage');
    $research = Research::factory()->create();
    $member = ResearchMember::factory()->create(['research_id' => $research->id]);

    $this->actingAs($this->user)
        ->delete(route('research.destroy', $research))
        ->assertRedirect(route('research.index'));

    $this->assertModelMissing($research);
    $this->assertModelMissing($member);
});

test('a person cannot be added to the same research twice', function () {
    $this->user->givePermissionTo('research.manage');
    $member = ResearchMember::factory()->create();

    $this->actingAs($this->user)
        ->post(route('research-members.store'), [
            'research_id' => $member->research_id,
            'user_id' => $member->user_id,
            'role' => 'Assistant',
        ])
        ->assertSessionHasErrors('user_id');

    expect(ResearchMember::where('research_id', $member->research_id)->count())->toBe(1);
});

test('updating a research member changes only the role', function () {
    $this->user->givePermissionTo('research.manage');
    $member = ResearchMember::factory()->create(['role' => 'Assistant']);
    $otherUser = User::factory()->create();

    $this->actingAs($this->user)
        ->patch(route('research-members.update', $member), [
            'user_id' => $otherUser->id,
            'role' => 'Lead Researcher',
        ])
        ->assertSessionHasNoErrors();

    $member->refresh();
    expect($member->role)->toBe('Lead Researcher')
        ->and($member->user_id)->not->toBe($otherUser->id);
});

test('research detail lists the publications that came from it', function () {
    $this->user->givePermissionTo('research.view');
    $research = Research::factory()->create();
    Publication::factory()->create(['research_id' => $research->id, 'title' => 'Linked Paper']);

    $this->actingAs($this->user)
        ->get(route('research.show', $research))
        ->assertInertia(fn (Assert $page) => $page
            ->component('research/show')
            ->has('research.publications', 1)
            ->where('research.publications.0.title', 'Linked Paper')
            ->has('people'));
});

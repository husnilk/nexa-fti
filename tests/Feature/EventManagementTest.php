<?php

use App\Models\Employee;
use App\Models\Event;
use App\Models\EventCommitteeMember;
use App\Models\EventDocument;
use App\Models\EventRegistration;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    Permission::findOrCreate('event.view', 'web');
    Permission::findOrCreate('event.manage', 'web');

    $this->organizer = Employee::factory()->create();
    $this->manager = User::find($this->organizer->id);
    $this->manager->givePermissionTo('event.manage');
});

/**
 * @return array<string, mixed>
 */
function eventPayload(array $overrides = []): array
{
    return array_merge([
        'title' => 'AI Ethics Seminar',
        'event_type' => 'seminar',
        'delivery_mode' => 'offline',
        'start_date' => '2026-12-10',
        'end_date' => '2026-12-10',
        'start_time' => '09:00',
        'end_time' => '12:00',
        'venue' => 'Main Auditorium',
        'quota' => 50,
        'status' => 'draft',
    ], $overrides);
}

test('viewers can list events but not change them', function () {
    $viewer = User::factory()->create();
    $viewer->givePermissionTo('event.view');

    actingAs($viewer)->get(route('events.index'))->assertSuccessful();
    actingAs($viewer)->post(route('events.store'), eventPayload())->assertForbidden();
    actingAs(User::factory()->create())->get(route('events.index'))->assertForbidden();
});

test('the event list filters by search, status and type and summarizes every event', function () {
    Event::factory()->create(['title' => 'Cloud Workshop', 'status' => 'draft', 'event_type' => 'workshop']);
    Event::factory()->create(['title' => 'Cloud Seminar', 'status' => 'published', 'event_type' => 'seminar', 'end_date' => now()->addWeek()]);
    Event::factory()->create(['title' => 'Data Seminar', 'status' => 'published', 'event_type' => 'seminar', 'end_date' => now()->subWeek()]);

    actingAs($this->manager)
        ->get(route('events.index', ['search' => 'Cloud', 'type' => 'seminar']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/index')
            ->has('events.data', 1)
            ->where('events.data.0.title', 'Cloud Seminar')
            ->where('summary.total', 3)
            ->where('summary.draft', 1)
            ->where('summary.published', 2)
            ->where('summary.upcoming', 1)
            ->where('filters.type', 'seminar'));

    actingAs($this->manager)
        ->get(route('events.index', ['status' => 'draft']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('events.data', 1)
            ->where('events.data.0.title', 'Cloud Workshop'));
});

test('creating an event makes a unique slug from the title and records the organizer', function () {
    Event::factory()->create(['slug' => 'ai-ethics-seminar']);

    actingAs($this->manager)
        ->from(route('events.index'))
        ->post(route('events.store'), eventPayload(['created_by' => $this->organizer->id]))
        ->assertRedirect(route('events.index'))
        ->assertInertiaFlash('toast.type', 'success');

    $event = Event::where('title', 'AI Ethics Seminar')->sole();

    expect($event->slug)->toBe('ai-ethics-seminar-2')
        ->and($event->created_by)->toBe($this->organizer->id)
        ->and($event->created_by_id)->toBe($this->organizer->id)
        ->and($event->published_at)->toBeNull();
});

test('an event cannot end before it starts', function () {
    actingAs($this->manager)
        ->post(route('events.store'), eventPayload([
            'created_by' => $this->organizer->id,
            'start_date' => '2026-12-10',
            'end_date' => '2026-12-09',
        ]))
        ->assertSessionHasErrors('end_date');

    expect(Event::count())->toBe(0);
});

test('an event can be updated while keeping its own slug', function () {
    $event = Event::factory()->create(['slug' => 'ai-ethics', 'status' => 'draft']);

    actingAs($this->manager)
        ->from(route('events.show', $event))
        ->patch(route('events.update', $event), eventPayload([
            'title' => 'AI Ethics, Revised',
            'slug' => 'ai-ethics',
            'created_by' => $this->organizer->id,
        ]))
        ->assertRedirect(route('events.show', $event))
        ->assertSessionHasNoErrors();

    expect($event->fresh())
        ->title->toBe('AI Ethics, Revised')
        ->slug->toBe('ai-ethics');
});

test('publishing a draft records who published it, and only drafts can be published', function () {
    $draft = Event::factory()->create(['status' => 'draft', 'published_by' => null, 'published_by_id' => null, 'published_at' => null]);

    actingAs($this->manager)
        ->from(route('events.show', $draft))
        ->post(route('events.publish', $draft))
        ->assertRedirect(route('events.show', $draft));

    expect($draft->fresh())
        ->status->toBe('published')
        ->published_by_id->toBe($this->manager->id)
        ->published_at->not->toBeNull();

    $cancelled = Event::factory()->create(['status' => 'cancelled']);

    actingAs($this->manager)
        ->post(route('events.publish', $cancelled))
        ->assertInertiaFlash('toast.type', 'error');

    expect($cancelled->fresh()->status)->toBe('cancelled');
});

test('deleting an event removes its registrations, committee members and documents', function () {
    $event = Event::factory()->create();
    EventRegistration::factory()->for($event)->create();
    EventCommitteeMember::factory()->for($event)->create();
    EventDocument::factory()->for($event)->create();

    actingAs($this->manager)
        ->delete(route('events.destroy', $event))
        ->assertRedirect(route('events.index'));

    expect(Event::count())->toBe(0)
        ->and(EventRegistration::count())->toBe(0)
        ->and(EventCommitteeMember::count())->toBe(0)
        ->and(EventDocument::count())->toBe(0);
});

test('the event detail lists its participants', function () {
    $event = Event::factory()->create();
    $registration = EventRegistration::factory()->for($event)->create();

    actingAs($this->manager)
        ->get(route('events.show', $event))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/show')
            ->has('event.event_registrations', 1)
            ->where('event.event_registrations.0.user.name', $registration->user->name)
            ->has('people')
            ->has('organizers'));
});

test('registering a participant issues their numbers and refuses the same person twice', function () {
    $event = Event::factory()->create(['quota' => 10]);
    $participant = User::factory()->create();

    actingAs($this->manager)
        ->from(route('events.show', $event))
        ->post(route('event-registrations.store'), [
            'event_id' => $event->id,
            'user_id' => $participant->id,
            'attendance_status' => 'registered',
        ])
        ->assertRedirect(route('events.show', $event))
        ->assertSessionHasNoErrors();

    $registration = EventRegistration::sole();

    expect($registration->registration_number)->toStartWith('REG-')
        ->and($registration->ticket_number)->toStartWith('TCK-')
        ->and($registration->certificate_number)->toStartWith('CERT-')
        ->and($registration->registered_at)->not->toBeNull();

    actingAs($this->manager)
        ->post(route('event-registrations.store'), [
            'event_id' => $event->id,
            'user_id' => $participant->id,
            'attendance_status' => 'registered',
        ])
        ->assertSessionHasErrors('user_id');

    expect(EventRegistration::count())->toBe(1);
});

test('a full event takes no more registrations, but cancelled ones free a place', function () {
    $event = Event::factory()->create(['quota' => 1]);
    $first = EventRegistration::factory()->for($event)->create(['attendance_status' => 'registered']);

    $register = fn () => actingAs($this->manager)->post(route('event-registrations.store'), [
        'event_id' => $event->id,
        'user_id' => User::factory()->create()->id,
        'attendance_status' => 'registered',
    ]);

    $register()->assertSessionHasErrors('user_id');
    expect(EventRegistration::count())->toBe(1);

    $first->update(['attendance_status' => 'cancelled']);

    $register()->assertSessionHasNoErrors();
    expect(EventRegistration::count())->toBe(2);
});

test('updating a registration changes only its attendance and notes', function () {
    $registration = EventRegistration::factory()->create(['attendance_status' => 'registered']);
    $original = $registration->only(['user_id', 'registration_number', 'ticket_number', 'certificate_number']);

    actingAs($this->manager)
        ->patch(route('event-registrations.update', $registration), [
            'attendance_status' => 'attended',
            'notes' => 'Arrived on time',
            'user_id' => User::factory()->create()->id,
            'ticket_number' => 'CHANGED',
        ])
        ->assertSessionHasNoErrors();

    $registration->refresh();

    expect($registration->attendance_status)->toBe('attended')
        ->and($registration->notes)->toBe('Arrived on time')
        ->and($registration->only(array_keys($original)))->toBe($original);
});

test('removing a registration returns to the event', function () {
    $registration = EventRegistration::factory()->create();

    actingAs($this->manager)
        ->from(route('events.show', $registration->event_id))
        ->delete(route('event-registrations.destroy', $registration))
        ->assertRedirect(route('events.show', $registration->event_id));

    expect(EventRegistration::count())->toBe(0);
});

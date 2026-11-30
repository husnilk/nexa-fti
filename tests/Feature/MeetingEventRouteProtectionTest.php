<?php

use App\Models\Event;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\get;
use function Pest\Laravel\post;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
});

test('guests are sent to sign in from the meeting, assignment and event pages', function (string $route) {
    get(route($route))->assertRedirect(route('login'));
})->with([
    'meetings.index',
    'assignments.index',
    'assignment-progresses.index',
    'events.index',
    'event-committee-members.index',
    'event-reminders.index',
    'event-attendances.index',
    'event-documents.index',
]);

test('guests cannot create event records', function (string $route) {
    $event = Event::factory()->create();

    post(route($route), ['event_id' => $event->id])->assertRedirect(route('login'));
})->with([
    'event-committee-members.store',
    'event-reminders.store',
    'event-attendances.store',
    'event-documents.store',
]);

test('signed-in users without event.manage cannot create event records', function (string $route) {
    $event = Event::factory()->create();

    actingAs(User::factory()->create())
        ->post(route($route), ['event_id' => $event->id])
        ->assertForbidden();
})->with([
    'event-committee-members.store',
    'event-reminders.store',
    'event-attendances.store',
    'event-documents.store',
]);

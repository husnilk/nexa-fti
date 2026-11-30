<?php

use App\Models\Committee;
use App\Models\Employee;
use App\Models\Meeting;
use App\Models\MeetingActionItem;
use App\Models\MeetingDocument;
use App\Models\MeetingExternalParticipant;
use App\Models\MeetingMinute;
use App\Models\MeetingParticipant;
use App\Models\MeetingRefreshmentItem;
use App\Models\MeetingRefreshmentRequest;
use App\Models\Permission;
use App\Models\Room;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);

    Permission::findOrCreate('meeting.view', 'web');
    Permission::findOrCreate('meeting.manage', 'web');
    app(PermissionRegistrar::class)->forgetCachedPermissions();

    $employee = Employee::factory()->create();
    $this->manager = User::find($employee->id);
    $this->manager->givePermissionTo('meeting.manage');
});

/**
 * A valid meeting form submission.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function meetingPayload(array $overrides = []): array
{
    return [
        'title' => 'Curriculum Review',
        'meeting_type' => 'offline',
        'meeting_date' => '2026-12-01',
        'start_time' => '09:00',
        'end_time' => '11:00',
        'status' => 'scheduled',
        'is_confidential' => false,
        ...$overrides,
    ];
}

test('users without a meeting permission cannot open the meeting list', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('meetings.index'))
        ->assertForbidden();
});

test('the meeting list filters by search, status and type and counts meetings', function () {
    $this->travelTo('2026-11-30 08:00');
    $viewer = User::factory()->create();
    $viewer->givePermissionTo('meeting.view');

    Meeting::factory()->create(['title' => 'Budget planning', 'status' => 'scheduled', 'meeting_type' => 'online', 'meeting_date' => '2026-12-05']);
    Meeting::factory()->create(['title' => 'Budget review', 'status' => 'completed', 'meeting_type' => 'online', 'meeting_date' => '2026-11-30']);
    Meeting::factory()->create(['title' => 'Budget sync', 'status' => 'scheduled', 'meeting_type' => 'offline', 'meeting_date' => '2026-11-01']);
    Meeting::factory()->create(['title' => 'Lab safety', 'status' => 'scheduled', 'meeting_type' => 'online', 'meeting_date' => '2026-11-20']);

    $this->actingAs($viewer)
        ->get(route('meetings.index', ['search' => 'Budget', 'status' => 'scheduled', 'type' => 'online']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('meetings/index')
            ->has('meetings.data', 1)
            ->where('meetings.data.0.title', 'Budget planning')
            ->where('summary.total', 4)
            ->where('summary.today', 1)
            ->where('summary.upcoming', 1)
            ->where('summary.completed', 1)
            ->where('filters.type', 'online'));
});

test('the meeting list search also matches the committee name', function () {
    $committee = Committee::factory()->create(['name' => 'Accreditation Task Force']);
    Meeting::factory()->create(['title' => 'Weekly sync', 'committee_id' => $committee->id]);
    Meeting::factory()->create(['title' => 'Lab safety', 'committee_id' => null]);

    $this->actingAs($this->manager)
        ->get(route('meetings.index', ['search' => 'Accreditation']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('meetings.data', 1)
            ->where('meetings.data.0.title', 'Weekly sync')
            ->where('meetings.data.0.committee.name', 'Accreditation Task Force'));
});

test('a meeting is created with its room and the legacy organizer copies kept in step', function () {
    $room = Room::factory()->create();
    $organizer = Employee::factory()->create();

    $this->actingAs($this->manager)
        ->from(route('meetings.index'))
        ->post(route('meetings.store'), meetingPayload([
            'room_id' => $room->id,
            'organizer_id' => $organizer->id,
        ]))
        ->assertRedirect(route('meetings.index'))
        ->assertSessionHasNoErrors();

    $meeting = Meeting::firstWhere('title', 'Curriculum Review');

    expect($meeting->room_id)->toBe($room->id)
        ->and($meeting->room->is($room))->toBeTrue()
        ->and($meeting->organizer_id)->toBe($organizer->id)
        ->and($meeting->organizer_id_id)->toBe($organizer->id)
        ->and($meeting->chairman_id_id)->toBe('');
});

test('an online meeting drops any room it was sent', function () {
    $room = Room::factory()->create();

    $this->actingAs($this->manager)
        ->post(route('meetings.store'), meetingPayload([
            'meeting_type' => 'online',
            'room_id' => $room->id,
            'online_link' => 'https://meet.example.com/abc',
        ]))
        ->assertSessionHasNoErrors();

    $meeting = Meeting::firstWhere('title', 'Curriculum Review');

    expect($meeting->room_id)->toBeNull()
        ->and($meeting->online_link)->toBe('https://meet.example.com/abc');
});

test('a meeting cannot end before it starts', function () {
    $this->actingAs($this->manager)
        ->post(route('meetings.store'), meetingPayload(['start_time' => '11:00', 'end_time' => '10:00']))
        ->assertSessionHasErrors('end_time');

    expect(Meeting::count())->toBe(0);
});

test('deleting a meeting removes everything recorded for it, including document files', function () {
    Storage::fake('public');
    Storage::disk('public')->put('meeting-documents/slides.pdf', 'pdf');

    $meeting = Meeting::factory()->create();
    MeetingParticipant::factory()->create(['meeting_id' => $meeting->id]);
    MeetingExternalParticipant::factory()->create(['meeting_id' => $meeting->id]);
    MeetingMinute::factory()->create(['meeting_id' => $meeting->id]);
    MeetingDocument::factory()->create(['meeting_id' => $meeting->id, 'file_path' => 'meeting-documents/slides.pdf']);
    MeetingActionItem::factory()->create(['meeting_id' => $meeting->id]);
    $request = MeetingRefreshmentRequest::factory()->create(['meeting_id' => $meeting->id]);
    MeetingRefreshmentItem::factory()->create(['meeting_refreshment_request_id' => $request->id]);

    $this->actingAs($this->manager)
        ->delete(route('meetings.destroy', $meeting))
        ->assertRedirect(route('meetings.index'));

    expect(Meeting::count())->toBe(0)
        ->and(MeetingParticipant::count())->toBe(0)
        ->and(MeetingExternalParticipant::count())->toBe(0)
        ->and(MeetingMinute::count())->toBe(0)
        ->and(MeetingDocument::count())->toBe(0)
        ->and(MeetingActionItem::count())->toBe(0)
        ->and(MeetingRefreshmentRequest::count())->toBe(0)
        ->and(MeetingRefreshmentItem::count())->toBe(0);
    Storage::disk('public')->assertMissing('meeting-documents/slides.pdf');
});

test('the meeting page lists its participants and records', function () {
    $viewer = User::factory()->create();
    $viewer->givePermissionTo('meeting.view');
    $meeting = Meeting::factory()->create();
    MeetingParticipant::factory()->create(['meeting_id' => $meeting->id]);
    MeetingActionItem::factory()->create(['meeting_id' => $meeting->id]);

    $this->actingAs($viewer)
        ->get(route('meetings.show', $meeting))
        ->assertInertia(fn (Assert $page) => $page
            ->component('meetings/show')
            ->has('meeting.meeting_participants', 1)
            ->has('meeting.meeting_participants.0.user.name')
            ->has('meeting.meeting_action_items', 1)
            ->has('people')
            ->has('employees'));
});

test('a person cannot be invited to the same meeting twice', function () {
    $meeting = Meeting::factory()->create();
    $existing = MeetingParticipant::factory()->create(['meeting_id' => $meeting->id]);

    $this->actingAs($this->manager)
        ->post(route('meeting-participants.store'), [
            'meeting_id' => $meeting->id,
            'user_id' => $existing->user_id,
            'role' => 'participant',
            'attendance_status' => 'invited',
        ])
        ->assertSessionHasErrors('user_id');

    expect(MeetingParticipant::count())->toBe(1);
});

test('editing a participant changes attendance but not the person or how attendance was taken', function () {
    $participant = MeetingParticipant::factory()->create(['attendance_method' => 'qr_scan', 'attendance_status' => 'invited']);
    $otherUser = User::factory()->create();

    $this->actingAs($this->manager)
        ->patch(route('meeting-participants.update', $participant), [
            'user_id' => $otherUser->id,
            'role' => 'speaker',
            'attendance_status' => 'attended',
            'check_in_time' => '2026-12-01 09:02:00',
            'check_out_time' => null,
            'notes' => null,
        ])
        ->assertSessionHasNoErrors();

    $participant->refresh();

    expect($participant->user_id)->not->toBe($otherUser->id)
        ->and($participant->role)->toBe('speaker')
        ->and($participant->attendance_status)->toBe('attended')
        ->and($participant->attendance_method)->toBe('qr_scan');
});

test('naming an approver on minutes stamps the approval time and rejects a duplicate version', function () {
    $meeting = Meeting::factory()->create();
    $approver = Employee::factory()->create();

    $payload = [
        'meeting_id' => $meeting->id,
        'version' => 1,
        'summary' => 'Agreed the new curriculum.',
        'approved_by' => $approver->id,
        'is_final' => true,
    ];

    $this->actingAs($this->manager)
        ->post(route('meeting-minutes.store'), $payload)
        ->assertSessionHasNoErrors();

    $minute = MeetingMinute::sole();

    expect($minute->approved_by)->toBe($approver->id)
        ->and($minute->approved_by_id)->toBe($approver->id)
        ->and($minute->approved_at)->not->toBeNull()
        ->and($minute->prepared_by_id)->toBe('');

    $this->actingAs($this->manager)
        ->post(route('meeting-minutes.store'), $payload)
        ->assertSessionHasErrors('version');
});

test('a meeting document is uploaded to storage and its file deleted with it', function () {
    Storage::fake('public');
    $meeting = Meeting::factory()->create();

    $this->actingAs($this->manager)
        ->post(route('meeting-documents.store'), [
            'meeting_id' => $meeting->id,
            'title' => 'Slides',
            'document_type' => 'presentation',
            'uploaded_by' => $this->manager->id,
            'file' => UploadedFile::fake()->create('slides.pdf', 100, 'application/pdf'),
        ])
        ->assertSessionHasNoErrors();

    $document = MeetingDocument::sole();

    expect($document->uploaded_by_id)->toBe($this->manager->id)
        ->and($document->uploaded_at)->not->toBeNull();
    Storage::disk('public')->assertExists($document->file_path);

    $this->actingAs($this->manager)
        ->delete(route('meeting-documents.destroy', $document))
        ->assertSessionHasNoErrors();

    Storage::disk('public')->assertMissing($document->file_path);
});

test('approving a refreshment request records the approver, and deleting it removes its items', function () {
    $meeting = Meeting::factory()->create();

    $this->actingAs($this->manager)
        ->post(route('meeting-refreshment-requests.store'), [
            'meeting_id' => $meeting->id,
            'request_date' => '2026-12-01',
            'participant_count' => 12,
            'status' => 'approved',
        ])
        ->assertSessionHasNoErrors();

    $request = MeetingRefreshmentRequest::sole();

    expect($request->approved_by)->toBe($this->manager->id)
        ->and($request->approved_at)->not->toBeNull()
        ->and($request->requested_by_id)->toBe('');

    MeetingRefreshmentItem::factory()->create(['meeting_refreshment_request_id' => $request->id]);

    $this->actingAs($this->manager)
        ->delete(route('meeting-refreshment-requests.destroy', $request))
        ->assertSessionHasNoErrors();

    expect(MeetingRefreshmentRequest::count())->toBe(0)
        ->and(MeetingRefreshmentItem::count())->toBe(0);
});

test('an action item can be left unassigned', function () {
    $meeting = Meeting::factory()->create();

    $this->actingAs($this->manager)
        ->post(route('meeting-action-items.store'), [
            'meeting_id' => $meeting->id,
            'title' => 'Send the memo',
            'assigned_to' => '',
            'due_date' => '',
            'status' => 'open',
        ])
        ->assertSessionHasNoErrors();

    $action = MeetingActionItem::sole();

    expect($action->assigned_to)->toBeNull()
        ->and($action->assigned_to_id)->toBe('');
});

test('users who may only view meetings cannot change their records', function (string $route) {
    $viewer = User::factory()->create();
    $viewer->givePermissionTo('meeting.view');

    $this->actingAs($viewer)
        ->post(route($route), ['meeting_id' => Meeting::factory()->create()->id])
        ->assertForbidden();
})->with([
    'meetings.store',
    'meeting-participants.store',
    'meeting-minutes.store',
    'meeting-documents.store',
    'meeting-action-items.store',
]);

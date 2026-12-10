<?php

use App\Models\Employee;
use App\Models\Permission;
use App\Models\Room;
use App\Models\RoomUsage;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    $this->user = User::factory()->create();
    Employee::factory()->create(['id' => $this->user->id]);

    // Create required permissions
    Permission::findOrCreate('room.request', 'web');
    Permission::findOrCreate('room.view', 'web');
    Permission::findOrCreate('room.manage', 'web');
    Permission::findOrCreate('room.approval', 'web');

    $this->user->givePermissionTo('room.request');
});

test('user can propose room usage for a public room', function () {
    $this->withoutExceptionHandling();
    $room = Room::factory()->create(['is_public' => true]);

    $data = [
        'room_id' => $room->id,
        'date' => now()->addDay()->toDateString(),
        'start_time' => '09:00',
        'end_time' => '11:00',
        'purpose' => 'Test usage',
    ];

    $this->actingAs($this->user)
        ->from(route('room-usages.index'))
        ->postJson(route('room-usages.store'), $data)
        ->assertRedirect(route('room-usages.index'));

    $usage = RoomUsage::sole();

    expect($usage->only(['room_id', 'user_id', 'purpose', 'status', 'start_time', 'end_time']))->toBe([
        'room_id' => $room->id,
        'user_id' => $this->user->id,
        'purpose' => 'Test usage',
        'status' => 'requested',
        'start_time' => '09:00',
        'end_time' => '11:00',
    ])->and($usage->date->toDateString())->toBe(now()->addDay()->toDateString());
});

test('room managers can book for another employee, and others only for themselves', function () {
    $room = Room::factory()->create(['is_public' => true]);
    $colleague = Employee::factory()->create();
    $booking = fn (array $input): array => [
        'room_id' => $room->id,
        'date' => now()->addDay()->toDateString(),
        'start_time' => '09:00',
        'end_time' => '11:00',
        'purpose' => 'Thesis defense',
        ...$input,
    ];

    $this->actingAs($this->user)
        ->post(route('room-usages.store'), $booking(['user_id' => $colleague->id]))
        ->assertSessionHasErrors('user_id');

    expect(RoomUsage::count())->toBe(0);

    $this->user->givePermissionTo('room.manage');

    $this->actingAs($this->user)
        ->post(route('room-usages.store'), $booking(['user_id' => $colleague->id]))
        ->assertSessionHasNoErrors();

    $this->actingAs($this->user)
        ->post(route('room-usages.store'), $booking(['date' => now()->addDays(2)->toDateString(), 'user_id' => null]))
        ->assertSessionHasNoErrors();

    expect(RoomUsage::orderBy('date')->pluck('user_id')->all())->toBe([$colleague->id, $this->user->id]);
});

test('only room managers get the requesters to choose from', function () {
    $this->actingAs($this->user)
        ->get(route('room-usages.index'))
        ->assertInertia(fn ($page) => $page->has('requesters', 0));

    $this->user->givePermissionTo('room.manage');

    $this->actingAs($this->user)
        ->get(route('room-usages.index'))
        ->assertInertia(fn ($page) => $page->has('requesters', Employee::where('status', Employee::STATUS_ACTIVE)->count()));
});

test('a booking needs a date from today and an end time after its start time', function (array $input, array $errors) {
    $this->travelTo('2026-12-04 10:00');
    $room = Room::factory()->create(['is_public' => true]);

    $this->actingAs($this->user)
        ->post(route('room-usages.store'), [
            'room_id' => $room->id,
            'purpose' => 'Test usage',
            ...$input,
        ])
        ->assertSessionHasErrors($errors);

    expect(RoomUsage::count())->toBe(0);
})->with([
    'a past date' => [['date' => '2026-12-03', 'start_time' => '13:00', 'end_time' => '15:00'], ['date']],
    'a start already passed today' => [['date' => '2026-12-04', 'start_time' => '09:00', 'end_time' => '11:00'], ['start_time']],
    'an end before the start' => [['date' => '2026-12-05', 'start_time' => '13:00', 'end_time' => '12:00'], ['end_time']],
    'a date and time in one field' => [['date' => '2026-12-05', 'start_time' => '2026-12-05 13:00', 'end_time' => '15:00'], ['start_time']],
]);

test('user cannot propose room usage for a private room', function () {
    $room = Room::factory()->create(['is_public' => false]);

    $data = [
        'room_id' => $room->id,
        'date' => now()->addDay()->toDateString(),
        'start_time' => '09:00',
        'end_time' => '11:00',
        'purpose' => 'Test usage',
    ];

    $this->actingAs($this->user)
        ->from(route('room-usages.index'))
        ->postJson(route('room-usages.store'), $data)
        ->assertRedirect(route('room-usages.index'))
        ->assertSessionHasErrors(['room_id']);
});

test('user can view their own room usages', function () {
    $room = Room::factory()->create(['is_public' => true]);
    $usage = RoomUsage::factory()->create([
        'user_id' => $this->user->id,
        'room_id' => $room->id,
    ]);

    $this->actingAs($this->user)
        ->get(route('room-usages.index'))
        ->assertSuccessful()
        ->assertSee($usage->purpose);
});

test('user without room permission cannot view others room usages', function () {
    $otherUser = User::factory()->create();
    $room = Room::factory()->create(['is_public' => true]);
    $usage = RoomUsage::factory()->create([
        'user_id' => $otherUser->id,
        'room_id' => $room->id,
        'purpose' => 'Other users purpose',
    ]);

    $this->actingAs($this->user)
        ->get(route('room-usages.index'))
        ->assertSuccessful()
        ->assertDontSee($usage->purpose);
});

test('user with room permission can view all room usages', function () {
    $this->user->givePermissionTo('room.view');

    $otherUser = User::factory()->create();
    $room = Room::factory()->create(['is_public' => true]);
    $usage = RoomUsage::factory()->create([
        'user_id' => $otherUser->id,
        'room_id' => $room->id,
        'purpose' => 'Other users purpose',
    ]);

    $this->actingAs($this->user)
        ->get(route('room-usages.index'))
        ->assertSuccessful()
        ->assertSee($usage->purpose);
});

test('the room\'s responsible employee approves its bookings, not room.approval holders', function () {
    $room = Room::factory()->create(['is_public' => true, 'responsible_employee_id' => $this->user->id]);
    $usage = RoomUsage::factory()->create(['room_id' => $room->id, 'status' => 'requested']);
    $approver = User::factory()->create();
    Employee::factory()->create(['id' => $approver->id]);
    $approver->givePermissionTo(['room.approval', 'room.manage']);

    $this->actingAs($approver)
        ->post(route('room-usages.approve', $usage))
        ->assertForbidden();

    $this->actingAs($this->user)
        ->post(route('room-usages.approve', $usage))
        ->assertRedirect();

    expect($usage->refresh()->only(['status', 'approved_by_id']))
        ->toBe(['status' => 'approved', 'approved_by_id' => $this->user->id]);
});

test('bookings of a room without a responsible employee are decided by room.approval holders', function () {
    $room = Room::factory()->create(['is_public' => true, 'responsible_employee_id' => null]);
    $usage = RoomUsage::factory()->create(['room_id' => $room->id, 'status' => 'requested']);
    $this->user->givePermissionTo('room.manage');

    $this->actingAs($this->user)
        ->post(route('room-usages.reject', $usage))
        ->assertForbidden();

    $this->user->givePermissionTo('room.approval');

    $this->actingAs($this->user)
        ->post(route('room-usages.reject', $usage))
        ->assertRedirect();

    expect($usage->refresh()->only(['status', 'approved_by_id']))
        ->toBe(['status' => 'rejected', 'approved_by_id' => $this->user->id]);
});

test('approvers see the bookings waiting on them and may decide only those', function () {
    $this->user->revokePermissionTo('room.request');
    $ownRoom = Room::factory()->create(['is_public' => true, 'responsible_employee_id' => $this->user->id]);
    $waiting = RoomUsage::factory()->create(['room_id' => $ownRoom->id, 'status' => 'requested']);
    RoomUsage::factory()->create(['room_id' => $ownRoom->id, 'status' => 'approved']);
    $otherRoom = Room::factory()->create(['is_public' => true]);
    RoomUsage::factory()->create(['room_id' => $otherRoom->id, 'status' => 'requested']);

    $this->actingAs($this->user)
        ->get(route('room-usages.index'))
        ->assertInertia(fn ($page) => $page
            ->has('roomUsages.data', 2)
            ->where('summary.awaiting', 1)
            ->where('isApprover', true)
            ->where('canSeeAll', true));

    $this->actingAs($this->user)
        ->get(route('room-usages.index', ['status' => 'awaiting']))
        ->assertInertia(fn ($page) => $page
            ->has('roomUsages.data', 1)
            ->where('roomUsages.data.0.id', $waiting->id)
            ->where('roomUsages.data.0.can_approve', true));

    $this->actingAs($this->user)
        ->get(route('room-usages.show', $waiting))
        ->assertInertia(fn ($page) => $page->where('can.approve', true));
});

test('user without room.request permission cannot view room usages', function () {
    $this->user->revokePermissionTo('room.request');

    $this->actingAs($this->user)
        ->get(route('room-usages.index'))
        ->assertForbidden();
});

test('user without room.request permission cannot propose room usage', function () {
    $this->user->revokePermissionTo('room.request');
    $room = Room::factory()->create(['is_public' => true]);

    $data = [
        'room_id' => $room->id,
        'date' => now()->addDay()->toDateString(),
        'start_time' => '09:00',
        'end_time' => '11:00',
        'purpose' => 'Test usage',
    ];

    $this->actingAs($this->user)
        ->postJson(route('room-usages.store'), $data)
        ->assertForbidden();
});

test('all users can view room usage report', function () {
    $this->user->revokePermissionTo('room.request');
    $room = Room::factory()->create(['is_public' => true]);
    $usage = RoomUsage::factory()->create([
        'room_id' => $room->id,
        'status' => 'approved',
        'purpose' => 'Public Meeting',
    ]);

    $this->actingAs($this->user)
        ->get(route('room-usages.report', ['room_id' => $room->id]))
        ->assertSuccessful()
        ->assertSee($room->name);
});

test('a booking that overlaps an approved one cannot be requested or approved', function () {
    $manager = User::factory()->create();
    Employee::factory()->create(['id' => $manager->id]);
    $manager->givePermissionTo(['room.view', 'room.manage']);

    $room = Room::factory()->create(['is_public' => true, 'responsible_employee_id' => $manager->id]);
    $date = now()->addDays(2)->toDateString();
    RoomUsage::factory()->create([
        'room_id' => $room->id,
        'date' => $date,
        'start_time' => '09:00',
        'end_time' => '11:00',
        'status' => 'approved',
    ]);
    $pending = RoomUsage::factory()->create([
        'room_id' => $room->id,
        'user_id' => $this->user->id,
        'date' => $date,
        'start_time' => '10:00',
        'end_time' => '12:00',
        'status' => 'requested',
    ]);

    $this->actingAs($this->user)
        ->from(route('room-usages.index'))
        ->post(route('room-usages.store'), [
            'room_id' => $room->id,
            'date' => $date,
            'start_time' => '09:30',
            'end_time' => '13:00',
            'purpose' => 'Clashing meeting',
        ])
        ->assertSessionHasErrors('start_time');

    $this->actingAs($this->user)
        ->post(route('room-usages.store'), [
            'room_id' => $room->id,
            'date' => now()->addDays(3)->toDateString(),
            'start_time' => '09:30',
            'end_time' => '13:00',
            'purpose' => 'Same hours, another day',
        ])
        ->assertSessionHasNoErrors();

    $this->actingAs($this->user)
        ->post(route('room-usages.store'), [
            'room_id' => $room->id,
            'date' => $date,
            'start_time' => '11:00',
            'end_time' => '12:00',
            'purpose' => 'Right after the approved one',
        ])
        ->assertSessionHasNoErrors();

    $this->actingAs($manager)
        ->from(route('room-usages.show', $pending))
        ->post(route('room-usages.approve', $pending))
        ->assertRedirect(route('room-usages.show', $pending));

    expect($pending->refresh()->status)->toBe('requested');

    $this->actingAs($manager)
        ->get(route('room-usages.show', $pending))
        ->assertInertia(fn ($page) => $page
            ->has('conflicts', 1)
            ->where('can.approve', true));
});

test('only pending bookings can be approved or rejected', function () {
    $manager = User::factory()->create();
    Employee::factory()->create(['id' => $manager->id]);
    $manager->givePermissionTo(['room.view', 'room.manage']);

    $rejected = RoomUsage::factory()->create([
        'room_id' => Room::factory()->create(['responsible_employee_id' => $manager->id])->id,
        'status' => 'rejected',
    ]);

    $this->actingAs($manager)->post(route('room-usages.approve', $rejected));

    expect($rejected->refresh()->status)->toBe('rejected');
});

test('requesters see only their own bookings with the summary and status filter', function () {
    $room = Room::factory()->create(['is_public' => true]);
    RoomUsage::factory()->create(['room_id' => $room->id, 'user_id' => $this->user->id, 'status' => 'requested']);
    RoomUsage::factory()->create(['room_id' => $room->id, 'user_id' => $this->user->id, 'status' => 'rejected']);
    RoomUsage::factory()->create(['room_id' => $room->id, 'status' => 'requested']);

    $this->actingAs($this->user)
        ->get(route('room-usages.index', ['status' => 'requested']))
        ->assertInertia(fn ($page) => $page
            ->component('room-usages/index')
            ->has('roomUsages.data', 1)
            ->where('summary.pending', 1)
            ->where('summary.rejected', 1)
            ->where('canSeeAll', false)
            ->where('isApprover', false));
});

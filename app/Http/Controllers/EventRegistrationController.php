<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\EventRegistrationStoreRequest;
use App\Http\Requests\EventRegistrationUpdateRequest;
use App\Models\Event;
use App\Models\EventRegistration;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class EventRegistrationController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:event.manage');
    }

    /**
     * Register a participant, issuing their registration, ticket and
     * certificate numbers. A full event takes no more registrations.
     */
    public function store(EventRegistrationStoreRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $event = Event::findOrFail($validated['event_id']);

        $taken = $event->eventRegistrations()->where('attendance_status', '!=', 'cancelled')->count();

        if ($event->quota !== null && $validated['attendance_status'] !== 'cancelled' && $taken >= $event->quota) {
            throw ValidationException::withMessages([
                'user_id' => __('The event is full: all :quota places are taken.', ['quota' => $event->quota]),
            ]);
        }

        EventRegistration::create($validated + [
            'registration_number' => $this->uniqueNumber('REG', 'registration_number'),
            'ticket_number' => $this->uniqueNumber('TCK', 'ticket_number'),
            'certificate_number' => $this->uniqueNumber('CERT', 'certificate_number'),
            'registered_at' => now(),
            'issued_at' => now(),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Participant registered successfully.')]);

        return back();
    }

    public function update(EventRegistrationUpdateRequest $request, EventRegistration $eventRegistration): RedirectResponse
    {
        $eventRegistration->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Participant registration updated successfully.')]);

        return back();
    }

    public function destroy(EventRegistration $eventRegistration): RedirectResponse
    {
        $eventRegistration->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Participant removed successfully.')]);

        return back();
    }

    /**
     * A number such as "TCK-7QK2M9XA" that no registration uses yet.
     */
    private function uniqueNumber(string $prefix, string $column): string
    {
        do {
            $number = $prefix.'-'.Str::upper(Str::random(8));
        } while (EventRegistration::where($column, $number)->exists());

        return $number;
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\MeetingParticipantStoreRequest;
use App\Http\Requests\MeetingParticipantUpdateRequest;
use App\Models\MeetingParticipant;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class MeetingParticipantController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:meeting.manage');
    }

    public function store(MeetingParticipantStoreRequest $request): RedirectResponse
    {
        MeetingParticipant::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Participant added successfully.')]);

        return back();
    }

    /**
     * Change a participant's role or attendance. Who the participant is stays fixed.
     */
    public function update(MeetingParticipantUpdateRequest $request, MeetingParticipant $meetingParticipant): RedirectResponse
    {
        $meetingParticipant->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Participant updated successfully.')]);

        return back();
    }

    public function destroy(MeetingParticipant $meetingParticipant): RedirectResponse
    {
        $meetingParticipant->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Participant removed successfully.')]);

        return back();
    }
}

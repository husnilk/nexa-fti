<?php

namespace App\Http\Controllers;

use App\Http\Requests\MeetingExternalParticipantStoreRequest;
use App\Http\Requests\MeetingExternalParticipantUpdateRequest;
use App\Models\MeetingExternalParticipant;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class MeetingExternalParticipantController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:meeting.manage');
    }

    public function store(MeetingExternalParticipantStoreRequest $request): RedirectResponse
    {
        MeetingExternalParticipant::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('External participant added successfully.')]);

        return back();
    }

    public function update(MeetingExternalParticipantUpdateRequest $request, MeetingExternalParticipant $meetingExternalParticipant): RedirectResponse
    {
        $meetingExternalParticipant->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('External participant updated successfully.')]);

        return back();
    }

    public function destroy(MeetingExternalParticipant $meetingExternalParticipant): RedirectResponse
    {
        $meetingExternalParticipant->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('External participant removed successfully.')]);

        return back();
    }
}

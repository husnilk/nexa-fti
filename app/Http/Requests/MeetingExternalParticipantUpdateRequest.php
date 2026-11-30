<?php

namespace App\Http\Requests;

class MeetingExternalParticipantUpdateRequest extends MeetingExternalParticipantStoreRequest
{
    /**
     * The guest stays on the same meeting.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return $this->guestRules();
    }
}

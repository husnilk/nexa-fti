<?php

namespace App\Http\Requests;

class MeetingParticipantUpdateRequest extends MeetingParticipantStoreRequest
{
    /**
     * The person stays fixed; only their role and attendance change.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...self::attendanceRules(['participant', 'moderator', 'speaker', 'note_taker']),
            'notes' => ['nullable', 'string'],
        ];
    }
}

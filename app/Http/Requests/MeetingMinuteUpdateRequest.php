<?php

namespace App\Http\Requests;

class MeetingMinuteUpdateRequest extends MeetingMinuteStoreRequest
{
    /**
     * The minutes stay on the same meeting.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $minute = $this->route('meeting_minute');

        return $this->minuteRules($minute->meeting_id, $minute->id);
    }
}

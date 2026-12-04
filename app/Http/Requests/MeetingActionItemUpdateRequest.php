<?php

namespace App\Http\Requests;

class MeetingActionItemUpdateRequest extends MeetingActionItemStoreRequest
{
    /**
     * The action stays on the same meeting.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return $this->actionRules();
    }
}

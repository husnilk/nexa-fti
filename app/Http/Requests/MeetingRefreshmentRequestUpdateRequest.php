<?php

namespace App\Http\Requests;

class MeetingRefreshmentRequestUpdateRequest extends MeetingRefreshmentRequestStoreRequest
{
    /**
     * The request stays on the same meeting.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return $this->requestRules();
    }
}

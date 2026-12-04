<?php

namespace App\Http\Requests;

class MeetingRefreshmentItemUpdateRequest extends MeetingRefreshmentItemStoreRequest
{
    /**
     * The item stays on the same refreshment request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return $this->itemRules();
    }
}

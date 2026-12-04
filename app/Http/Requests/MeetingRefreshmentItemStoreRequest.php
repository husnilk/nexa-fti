<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class MeetingRefreshmentItemStoreRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'meeting_refreshment_request_id' => ['required', 'string', 'exists:meeting_refreshment_requests,id'],
            ...$this->itemRules(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function itemRules(): array
    {
        return [
            'item_name' => ['required', 'string', 'max:255'],
            'quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'estimated_cost' => ['nullable', 'numeric', 'between:0,999999999999.99'],
            'notes' => ['nullable', 'string'],
        ];
    }
}

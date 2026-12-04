<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MeetingRefreshmentRequestStoreRequest extends FormRequest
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
            'meeting_id' => ['required', 'string', 'exists:meetings,id'],
            ...$this->requestRules(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function requestRules(): array
    {
        return [
            'requested_by' => ['nullable', 'string', 'exists:employees,id'],
            'request_date' => ['required', 'date'],
            'participant_count' => ['required', 'integer', 'min:1', 'max:100000'],
            'notes' => ['nullable', 'string'],
            'status' => ['required', Rule::in(['draft', 'pending', 'approved', 'rejected', 'fulfilled'])],
        ];
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $this->merge(['requested_by' => $this->input('requested_by') ?: null]);
    }
}

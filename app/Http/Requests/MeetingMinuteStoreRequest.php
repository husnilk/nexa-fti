<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MeetingMinuteStoreRequest extends FormRequest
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
            ...$this->minuteRules((string) $this->input('meeting_id')),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function minuteRules(string $meetingId, ?string $ignoreId = null): array
    {
        return [
            'version' => [
                'required',
                'integer',
                'min:1',
                Rule::unique('meeting_minutes')->where('meeting_id', $meetingId)->ignore($ignoreId),
            ],
            'summary' => ['required', 'string'],
            'decisions' => ['nullable', 'string'],
            'next_actions' => ['nullable', 'string'],
            'prepared_by' => ['nullable', 'string', 'exists:employees,id'],
            'approved_by' => ['nullable', 'string', 'exists:employees,id'],
            'is_final' => ['required', 'boolean'],
        ];
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'prepared_by' => $this->input('prepared_by') ?: null,
            'approved_by' => $this->input('approved_by') ?: null,
        ]);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'version.unique' => __('This meeting already has minutes with this version number.'),
        ];
    }
}

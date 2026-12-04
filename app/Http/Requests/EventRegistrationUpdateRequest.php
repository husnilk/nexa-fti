<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EventRegistrationUpdateRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Only the attendance and notes change; the participant and their issued
     * numbers stay as they are.
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'attendance_status' => ['required', Rule::in(['registered', 'attended', 'no_show', 'cancelled'])],
            'notes' => ['nullable', 'string'],
        ];
    }
}

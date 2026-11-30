<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EventRegistrationStoreRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request. Registration,
     * ticket and certificate numbers are issued by the controller.
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'event_id' => ['required', 'integer', 'exists:events,id'],
            'user_id' => [
                'required',
                'string',
                'exists:users,id',
                Rule::unique('event_registrations', 'user_id')->where('event_id', $this->input('event_id')),
            ],
            'attendance_status' => ['required', Rule::in(['registered', 'attended', 'no_show', 'cancelled'])],
            'notes' => ['nullable', 'string'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'user_id.unique' => __('This person is already registered for the event.'),
        ];
    }
}

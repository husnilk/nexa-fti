<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MeetingExternalParticipantStoreRequest extends FormRequest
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
            'attendance_method' => ['required', Rule::in(['manual', 'qr_scan'])],
            ...$this->guestRules(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function guestRules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'institution' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            ...MeetingParticipantStoreRequest::attendanceRules(['participant', 'speaker', 'guest']),
        ];
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'attendance_method' => $this->input('attendance_method') ?: 'manual',
            'check_in_time' => $this->input('check_in_time') ?: null,
            'check_out_time' => $this->input('check_out_time') ?: null,
        ]);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'check_out_time.after_or_equal' => __('Check-out cannot be before check-in.'),
        ];
    }
}

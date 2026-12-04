<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MeetingParticipantStoreRequest extends FormRequest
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
            'user_id' => [
                'required',
                'string',
                'exists:users,id',
                Rule::unique('meeting_participants')->where('meeting_id', $this->input('meeting_id')),
            ],
            ...self::attendanceRules(['participant', 'moderator', 'speaker', 'note_taker']),
            'attendance_method' => ['required', Rule::in(['manual', 'qr_scan'])],
            'notes' => ['nullable', 'string'],
        ];
    }

    /**
     * Role and attendance rules shared by staff and external participants.
     * How attendance was recorded is set when the person is added and kept
     * on later edits.
     *
     * @param  list<string>  $roles
     * @return array<string, mixed>
     */
    public static function attendanceRules(array $roles): array
    {
        return [
            'role' => ['required', Rule::in($roles)],
            'attendance_status' => ['required', Rule::in(['invited', 'attended', 'absent'])],
            'check_in_time' => ['nullable', 'date'],
            'check_out_time' => ['nullable', 'date', 'after_or_equal:check_in_time'],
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
            'user_id.unique' => __('This person is already a participant of the meeting.'),
            'check_out_time.after_or_equal' => __('Check-out cannot be before check-in.'),
        ];
    }
}

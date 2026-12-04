<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MeetingStoreRequest extends FormRequest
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
            'committee_id' => ['nullable', 'string', 'exists:committees,id'],
            'title' => ['required', 'string', 'max:255'],
            'agenda' => ['nullable', 'string'],
            'meeting_type' => ['required', Rule::in(['offline', 'online', 'hybrid'])],
            'meeting_date' => ['required', 'date'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'room_id' => ['nullable', 'string', 'exists:rooms,id'],
            'online_platform' => ['nullable', 'string', 'max:255'],
            'online_link' => ['nullable', 'url', 'max:255'],
            'organizer_id' => ['nullable', 'string', 'exists:employees,id'],
            'chairman_id' => ['nullable', 'string', 'exists:employees,id'],
            'status' => ['required', Rule::in(['draft', 'scheduled', 'completed', 'cancelled'])],
            'is_confidential' => ['required', 'boolean'],
        ];
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $meetingType = $this->input('meeting_type');

        // Fields that do not apply to the chosen meeting type are dropped
        // rather than rejected, so switching the type in the form just works.
        $this->merge([
            'room_id' => in_array($meetingType, ['offline', 'hybrid'], true) ? $this->input('room_id') ?: null : null,
            'online_platform' => in_array($meetingType, ['online', 'hybrid'], true) ? $this->input('online_platform') ?: null : null,
            'online_link' => in_array($meetingType, ['online', 'hybrid'], true) ? $this->input('online_link') ?: null : null,
            'committee_id' => $this->input('committee_id') ?: null,
            'organizer_id' => $this->input('organizer_id') ?: null,
            'chairman_id' => $this->input('chairman_id') ?: null,
            'start_time' => $this->shortTime($this->input('start_time')),
            'end_time' => $this->shortTime($this->input('end_time')),
        ]);
    }

    /**
     * The validated meeting, with the legacy organizer and chairman copies
     * kept in step with the real columns.
     *
     * @return array<string, mixed>
     */
    public function meetingData(): array
    {
        $data = $this->validated();

        return [
            ...$data,
            'organizer_id_id' => $data['organizer_id'] ?? '',
            'chairman_id_id' => $data['chairman_id'] ?? '',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'end_time.after' => __('The meeting must end after it starts.'),
        ];
    }

    /**
     * "09:00:00" as stored by the database becomes "09:00".
     */
    private function shortTime(mixed $time): mixed
    {
        return is_string($time) && preg_match('/^\d{2}:\d{2}:\d{2}$/', $time) ? substr($time, 0, 5) : $time;
    }
}

<?php

namespace App\Http\Requests;

use App\Http\Controllers\EventController;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EventUpdateRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * The organizer is stored in both organizer columns; the form sends it once.
     */
    protected function prepareForValidation(): void
    {
        if ($this->filled('created_by') && ! $this->filled('created_by_id')) {
            $this->merge(['created_by_id' => $this->input('created_by')]);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'alpha_dash', Rule::unique('events', 'slug')->ignore($this->route('event'))],
            'description' => ['nullable', 'string'],
            'objectives' => ['nullable', 'string'],
            'event_type' => ['required', Rule::in(EventController::TYPES)],
            'delivery_mode' => ['required', Rule::in(['offline', 'online', 'hybrid'])],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'start_time' => ['nullable', 'date_format:H:i,H:i:s'],
            'end_time' => ['nullable', 'date_format:H:i,H:i:s'],
            'venue' => ['nullable', 'string', 'max:255'],
            'online_platform' => ['nullable', 'string', 'max:255'],
            'online_link' => ['nullable', 'url', 'max:255'],
            'quota' => ['nullable', 'integer', 'min:1'],
            'registration_deadline' => ['nullable', 'date'],
            'cover_image' => ['nullable', 'string', 'max:255'],
            'banner_image' => ['nullable', 'url', 'max:255'],
            'status' => ['required', Rule::in(EventController::STATUSES)],
            'created_by' => ['required', 'string', 'exists:employees,id'],
            'created_by_id' => ['required', 'string', 'exists:employees,id'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'created_by' => __('organizer'),
            'created_by_id' => __('organizer'),
        ];
    }
}

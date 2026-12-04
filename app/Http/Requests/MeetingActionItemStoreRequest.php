<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MeetingActionItemStoreRequest extends FormRequest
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
            ...$this->actionRules(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function actionRules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'assigned_to' => ['nullable', 'string', 'exists:employees,id'],
            'due_date' => ['nullable', 'date'],
            'status' => ['required', Rule::in(['open', 'in_progress', 'completed', 'cancelled'])],
        ];
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'assigned_to' => $this->input('assigned_to') ?: null,
            'due_date' => $this->input('due_date') ?: null,
        ]);
    }
}

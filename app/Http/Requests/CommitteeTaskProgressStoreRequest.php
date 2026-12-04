<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class CommitteeTaskProgressStoreRequest extends FormRequest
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
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'committee_task_id' => ['required', 'string', 'exists:committee_tasks,id'],
            'progress_date' => ['required', 'date'],
            'progress_percentage' => ['required', 'numeric', 'between:0,100'],
            'description' => ['required', 'string'],
        ];
    }
}

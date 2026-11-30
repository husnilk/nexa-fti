<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class CommitteeProgressStoreRequest extends FormRequest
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
            'committee_id' => ['required', 'string', 'exists:committees,id'],
            'progress_date' => ['required', 'date'],
            'progress_percentage' => ['required', 'numeric', 'between:0,100'],
            'summary' => ['required', 'string'],
            'issues' => ['nullable', 'string'],
            'risks' => ['nullable', 'string'],
            'next_plan' => ['nullable', 'string'],
        ];
    }
}

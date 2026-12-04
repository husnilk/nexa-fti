<?php

namespace App\Http\Requests;

use App\Models\Committee;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommitteeUpdateRequest extends FormRequest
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
            'code' => ['required', 'string', 'max:50', Rule::unique('committees', 'code')->ignore($this->route('committee'))],
            'name' => ['required', 'string', 'max:255'],
            'objective' => ['nullable', 'string'],
            'expected_outcome' => ['nullable', 'string'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'status' => ['required', Rule::in(Committee::STATUSES)],
            'chairman_id' => ['nullable', 'string', 'exists:employees,id'],
            'organization_id' => ['nullable', 'string', 'exists:organizations,id'],
            'description' => ['nullable', 'string'],
        ];
    }
}

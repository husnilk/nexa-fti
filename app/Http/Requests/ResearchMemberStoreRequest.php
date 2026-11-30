<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ResearchMemberStoreRequest extends FormRequest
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
     */
    public function rules(): array
    {
        return [
            'research_id' => ['required', 'string', 'exists:research,id'],
            'user_id' => [
                'required',
                'string',
                'exists:users,id',
                Rule::unique('research_members')->where('research_id', $this->input('research_id')),
            ],
            'role' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'user_id.unique' => __('This person is already a member of the research.'),
        ];
    }
}

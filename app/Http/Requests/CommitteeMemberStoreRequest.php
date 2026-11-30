<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommitteeMemberStoreRequest extends FormRequest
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
        $committeeId = $this->input('committee_id');

        return [
            'committee_id' => ['required', 'string', 'exists:committees,id'],
            'user_id' => [
                'nullable',
                'required_without:external_name',
                'string',
                'exists:employees,id',
                Rule::unique('committee_members')->where('committee_id', $committeeId),
            ],
            'external_name' => ['nullable', 'required_without:user_id', 'string', 'max:255'],
            'role' => ['required', 'string', 'max:255'],
            'is_leader' => ['boolean'],
            'supervisor_id' => [
                'nullable',
                'string',
                Rule::exists('committee_members', 'id')->where('committee_id', $committeeId),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'user_id.unique' => __('This person is already a member of the committee.'),
            'user_id.required_without' => __('Choose a staff member or enter an external name.'),
            'external_name.required_without' => __('Choose a staff member or enter an external name.'),
        ];
    }
}

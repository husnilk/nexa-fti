<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommitteeMemberUpdateRequest extends FormRequest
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
        $member = $this->route('committee_member');

        return [
            'role' => ['required', 'string', 'max:255'],
            'is_leader' => ['boolean'],
            'supervisor_id' => [
                'nullable',
                'string',
                Rule::notIn([$member->id]),
                Rule::exists('committee_members', 'id')->where('committee_id', $member->committee_id),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'supervisor_id.not_in' => __('A member cannot supervise themselves.'),
        ];
    }
}

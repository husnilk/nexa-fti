<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommunityServiceMemberStoreRequest extends FormRequest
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
            'community_service_id' => ['required', 'string', 'exists:community_services,id'],
            'user_id' => [
                'required',
                'string',
                'exists:users,id',
                Rule::unique('community_service_members')->where('community_service_id', $this->input('community_service_id')),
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
            'user_id.unique' => __('This person is already a member of the community service.'),
        ];
    }
}

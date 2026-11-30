<?php

namespace App\Http\Requests;

use App\Models\CommitteeTask;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommitteeTaskStoreRequest extends FormRequest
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
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'assigned_to' => [
                'nullable',
                'string',
                Rule::exists('committee_members', 'id')->where('committee_id', $committeeId),
            ],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'priority' => ['required', Rule::in(CommitteeTask::PRIORITIES)],
            'status' => ['required', Rule::in(CommitteeTask::STATUSES)],
            'completion_percentage' => ['nullable', 'numeric', 'between:0,100'],
        ];
    }
}

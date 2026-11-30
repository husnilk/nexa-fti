<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MeetingDocumentStoreRequest extends FormRequest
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
            'file' => ['required', 'file', 'max:20480'],
            ...$this->documentRules(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function documentRules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'document_type' => ['required', Rule::in(['photo', 'minutes', 'presentation', 'recording', 'attendance', 'other'])],
            'uploaded_by' => ['required', 'string', 'exists:employees,id'],
        ];
    }
}

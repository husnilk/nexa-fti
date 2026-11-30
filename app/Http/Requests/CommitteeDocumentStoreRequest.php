<?php

namespace App\Http\Requests;

use App\Models\CommitteeDocument;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommitteeDocumentStoreRequest extends FormRequest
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
            'title' => ['required', 'string', 'max:255'],
            'document_type' => ['required', Rule::in(CommitteeDocument::TYPES)],
            'file' => ['required', 'file', 'max:20480'],
        ];
    }
}

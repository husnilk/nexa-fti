<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class DocumentUpdateRequest extends FormRequest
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
            'title' => ['required', 'string'],
            'document_type_id' => ['required', 'exists:document_types,id'],
            'organisation_id' => ['required', 'exists:organizations,id'],
            'document_no' => ['nullable', 'string'],
        ];
    }
}

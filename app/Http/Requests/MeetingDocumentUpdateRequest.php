<?php

namespace App\Http\Requests;

class MeetingDocumentUpdateRequest extends MeetingDocumentStoreRequest
{
    /**
     * A new file is optional; without one the current file is kept.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'file' => ['nullable', 'file', 'max:20480'],
            ...$this->documentRules(),
        ];
    }
}

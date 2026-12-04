<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PublicationAuthorStoreRequest extends FormRequest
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
            'publication_id' => ['required', 'string', 'exists:publications,id'],
            'user_id' => [
                'required',
                'string',
                'exists:users,id',
                Rule::unique('publication_authors')->where('publication_id', $this->input('publication_id')),
            ],
            'author_id' => ['required', 'string', 'exists:users,id'],
            'author_order' => ['required', 'integer', 'min:1'],
            'is_corresponding' => ['boolean'],
        ];
    }

    /**
     * The author is the chosen person unless the request names one.
     */
    protected function prepareForValidation(): void
    {
        $this->mergeIfMissing(['author_id' => $this->input('user_id')]);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'user_id.unique' => __('This person is already an author of the publication.'),
        ];
    }
}

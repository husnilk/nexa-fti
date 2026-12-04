<?php

namespace App\Http\Requests;

use App\Models\CommitteeBudget;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommitteeExpenseStoreRequest extends FormRequest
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
            'expense_number' => ['required', 'string', 'max:50', 'unique:committee_expenses,expense_number'],
            'expense_date' => ['required', 'date'],
            'description' => ['nullable', 'string'],
            'status' => ['required', Rule::in(CommitteeBudget::STATUSES)],
        ];
    }
}

<?php

namespace App\Http\Requests;

use App\Models\CommitteeBudget;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommitteeExpenseUpdateRequest extends FormRequest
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
            'expense_number' => ['required', 'string', 'max:50', Rule::unique('committee_expenses', 'expense_number')->ignore($this->route('committee_expense'))],
            'expense_date' => ['required', 'date'],
            'description' => ['nullable', 'string'],
            'status' => ['required', Rule::in(CommitteeBudget::STATUSES)],
        ];
    }
}

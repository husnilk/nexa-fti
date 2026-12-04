<?php

namespace App\Http\Requests;

use App\Models\CommitteeBudget;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommitteeBudgetUpdateRequest extends FormRequest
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
            'budget_number' => ['required', 'string', 'max:50', Rule::unique('committee_budgets', 'budget_number')->ignore($this->route('committee_budget'))],
            'title' => ['required', 'string', 'max:255'],
            'prepared_at' => ['required', 'date'],
            'status' => ['required', Rule::in(CommitteeBudget::STATUSES)],
        ];
    }
}

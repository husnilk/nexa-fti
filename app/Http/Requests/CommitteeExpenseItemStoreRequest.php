<?php

namespace App\Http\Requests;

use App\Models\CommitteeBudget;
use App\Models\CommitteeExpense;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommitteeExpenseItemStoreRequest extends FormRequest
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
        $committeeId = CommitteeExpense::query()->whereKey($this->input('committee_expense_id'))->value('committee_id');

        return [
            'committee_expense_id' => ['required', 'string', 'exists:committee_expenses,id'],
            'committee_budget_item_id' => [
                'nullable',
                'string',
                Rule::exists('committee_budget_items', 'id')->whereIn(
                    'committee_budget_id',
                    CommitteeBudget::query()->where('committee_id', $committeeId)->select('id'),
                ),
            ],
            'description' => ['required', 'string', 'max:255'],
            'quantity' => ['required', 'numeric', 'gt:0', 'max:9999999999.99'],
            'unit_price' => ['required', 'numeric', 'min:0', 'max:999999999999.99'],
            'receipt_number' => ['nullable', 'string', 'max:255'],
            'receipt_file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'committee_budget_item_id.exists' => __('Choose a budget line of this committee.'),
        ];
    }
}

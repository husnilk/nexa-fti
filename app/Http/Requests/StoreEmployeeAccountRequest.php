<?php

namespace App\Http\Requests;

use App\Models\Account;
use App\Models\EmployeeAccount;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Link an employee to an account, or change their id in it. The employee of
 * an existing link cannot change.
 */
class StoreEmployeeAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('hr.admin');
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Account $account */
        $account = $this->route('account');
        $link = $this->route('employee_account');
        $linkId = $link instanceof EmployeeAccount ? $link->id : null;

        return [
            'employee_id' => $linkId ? ['prohibited'] : [
                'required', 'string', 'exists:employees,id',
                Rule::unique('employee_account', 'employee_id')->where('account_id', $account->id),
            ],
            'employee_account_id' => [
                'required', 'string', 'max:255',
                Rule::unique('employee_account', 'employee_account_id')
                    ->where('account_id', $account->id)
                    ->ignore($linkId),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'employee_id.unique' => __('This employee already holds this account.'),
            'employee_account_id.unique' => __('This account ID is already used by another employee.'),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'employee_id' => __('Employee'),
            'employee_account_id' => __('Account ID'),
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'employee_account_id' => is_string($this->input('employee_account_id'))
                ? trim($this->input('employee_account_id'))
                : $this->input('employee_account_id'),
        ]);
    }
}

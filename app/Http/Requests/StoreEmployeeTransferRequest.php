<?php

namespace App\Http\Requests;

use App\Models\Employee;
use App\Models\EmployeeTransfer;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreEmployeeTransferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', EmployeeTransfer::class);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'employee_id' => ['required', 'uuid', 'exists:employees,id'],
            'transfer_date' => ['required', 'date'],
            'decree_number' => ['required', 'string', 'max:255'],
        ];
    }

    /**
     * The employee must belong to another organization and have no open request.
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->has('employee_id')) {
                    return;
                }

                $employee = Employee::find($this->input('employee_id'));

                if ($employee->organization_id === null) {
                    $validator->errors()->add('employee_id', __('This employee has no organization to transfer from.'));
                } elseif ($employee->organization_id === $this->user()->employee->organization_id) {
                    $validator->errors()->add('employee_id', __('This employee already belongs to your organization.'));
                } elseif ($employee->transfers()->pending()->exists()) {
                    $validator->errors()->add('employee_id', __('This employee already has a pending transfer request.'));
                }
            },
        ];
    }
}

<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class EquipmentDistributionStoreRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * A distribution goes to one employee or one room, never both. Its status
     * is not taken from the form: it starts pending and moves when the
     * recipient responds.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'equipment_id' => ['required', 'string', 'exists:equipment,id'],
            'employee_id' => ['nullable', 'required_without:room_id', 'string', 'exists:employees,id'],
            'room_id' => ['nullable', 'required_without:employee_id', 'string', 'exists:rooms,id'],
            'assigned_date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($this->employee_id && $this->room_id) {
                $validator->errors()->add('employee_id', __('You can distribute to a room or to a user. But not both.'));
                $validator->errors()->add('room_id', __('You can distribute to a room or to a user. But not both.'));
            }
        });
    }
}

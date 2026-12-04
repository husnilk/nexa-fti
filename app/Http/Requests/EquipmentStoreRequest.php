<?php

namespace App\Http\Requests;

use App\Models\Equipment;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EquipmentStoreRequest extends FormRequest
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
     * @return array<string, list<ValidationRule|string>>
     */
    public function rules(): array
    {
        $equipment = $this->route('equipment');
        $ignore = $equipment instanceof Equipment ? $equipment->id : null;

        return [
            'equipment_model_id' => ['required', 'string', 'exists:equipment_models,id'],
            'equipment_number' => ['required', 'string', 'max:100', Rule::unique('equipment', 'equipment_number')->ignore($ignore)],
            'serial_number' => ['nullable', 'string', 'max:100', Rule::unique('equipment', 'serial_number')->ignore($ignore)],
            'acquisition_date' => ['nullable', 'date', 'before_or_equal:today'],
            'acquisition_cost' => ['nullable', 'numeric', 'between:0,999999999999.99'],
            'residual_value' => [
                'nullable',
                'numeric',
                'between:0,999999999999.99',
                ...($this->filled('acquisition_cost') ? ['lte:acquisition_cost'] : []),
            ],
            'useful_life' => ['nullable', 'integer', 'between:1,100'],
            'condition' => ['required', Rule::in(Equipment::CONDITIONS)],
            'status' => ['required', Rule::in(Equipment::STATUSES)],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'residual_value.lte' => __('The residual value cannot be more than the acquisition cost.'),
        ];
    }
}

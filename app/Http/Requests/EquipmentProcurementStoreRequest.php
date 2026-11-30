<?php

namespace App\Http\Requests;

use App\Models\EquipmentModel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EquipmentProcurementStoreRequest extends FormRequest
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
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'request_date' => ['required', 'date'],
            'status' => ['required', Rule::in(['draft', 'pending'])],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.equipment_model_id' => ['required', 'string', 'distinct', Rule::exists(EquipmentModel::class, 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'items.*.estimated_unit_price' => ['nullable', 'numeric', 'min:0', 'max:999999999999.99'],
            'items.*.specification' => ['nullable', 'string', 'max:2000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'items.required' => __('Add at least one item.'),
            'items.min' => __('Add at least one item.'),
            'items.*.equipment_model_id.required' => __('Choose an equipment model for every line.'),
            'items.*.equipment_model_id.distinct' => __('Each equipment model can only be listed once.'),
        ];
    }

    /**
     * A procurement sent without a status is submitted for approval.
     */
    protected function prepareForValidation(): void
    {
        if (! $this->filled('status')) {
            $this->merge(['status' => 'pending']);
        }
    }
}

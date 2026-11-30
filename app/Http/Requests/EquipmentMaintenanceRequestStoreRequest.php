<?php

namespace App\Http\Requests;

use App\Models\Equipment;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EquipmentMaintenanceRequestStoreRequest extends FormRequest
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
            'equipment_id' => ['required', 'string', Rule::exists(Equipment::class, 'id')],
            'problem_description' => ['required', 'string', 'max:5000'],
            'priority' => ['required', Rule::in(['low', 'medium', 'high'])],
            'photo' => ['nullable', 'image', 'max:5120'],
        ];
    }

    /**
     * A report filed without a priority is treated as medium.
     */
    protected function prepareForValidation(): void
    {
        if (! $this->filled('priority')) {
            $this->merge(['priority' => 'medium']);
        }
    }
}

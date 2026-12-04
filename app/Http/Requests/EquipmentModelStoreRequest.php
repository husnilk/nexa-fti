<?php

namespace App\Http\Requests;

use App\Models\EquipmentModel;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EquipmentModelStoreRequest extends FormRequest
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
        $model = $this->route('equipmentModel');

        return [
            'equipment_category_id' => ['required', 'string', 'exists:equipment_categories,id'],
            'manufacturer' => ['nullable', 'string', 'max:255'],
            'brand' => ['nullable', 'string', 'max:255'],
            'model_name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('equipment_models', 'model_name')
                    ->where('brand', $this->input('brand'))
                    ->ignore($model instanceof EquipmentModel ? $model->id : null),
            ],
            'specification' => ['nullable', 'string', 'max:5000'],
            'default_useful_life' => ['nullable', 'integer', 'between:1,100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'model_name.unique' => __('This brand already has a model with that name.'),
        ];
    }
}

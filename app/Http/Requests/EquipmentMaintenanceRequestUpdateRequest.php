<?php

namespace App\Http\Requests;

class EquipmentMaintenanceRequestUpdateRequest extends EquipmentMaintenanceRequestStoreRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'remove_photo' => ['nullable', 'boolean'],
        ];
    }
}

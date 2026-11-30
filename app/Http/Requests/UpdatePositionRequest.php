<?php

namespace App\Http\Requests;

use App\Models\Position;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePositionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('organization.manage');
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'parent_id' => [
                'nullable',
                'uuid',
                'exists:positions,id',
                Rule::notIn([$this->route('position')?->id]),
                function (string $attribute, mixed $value, Closure $fail): void {
                    if ($value && $this->isDescendantOfCurrentPosition((string) $value)) {
                        $fail(__('A position cannot be placed under one of its own sub-positions.'));
                    }
                },
            ],
            'grade' => ['required', 'integer', 'min:0'],
            'job_value' => ['required', 'integer', 'min:0'],
            'cg' => ['required', 'integer', 'min:0'],
            'skp_point' => ['required', 'integer', 'min:0'],
            'is_active' => ['required', 'integer', 'in:0,1'],
            'qualification' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
        ];
    }

    /**
     * Whether the given position sits somewhere below the position being
     * updated, which would make the hierarchy loop.
     */
    private function isDescendantOfCurrentPosition(string $positionId): bool
    {
        $currentId = $this->route('position')?->id;
        $visited = [];

        while ($positionId !== '' && ! in_array($positionId, $visited, true)) {
            if ($positionId === $currentId) {
                return true;
            }

            $visited[] = $positionId;
            $positionId = (string) Position::query()->whereKey($positionId)->value('parent_id');
        }

        return false;
    }
}

<?php

namespace App\Http\Requests;

use App\Models\Employee;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class RoomUsageStoreRequest extends FormRequest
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
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'room_id' => [
                'required',
                'uuid',
                Rule::exists('rooms', 'id')->where(function ($query) {
                    $query->where('is_public', true);
                }),
            ],
            'user_id' => $this->user()->can('room.manage')
                ? ['nullable', 'uuid', Rule::exists('employees', 'id')->where('status', Employee::STATUS_ACTIVE)]
                : ['nullable', Rule::in([$this->user()->id])],
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'purpose' => ['required', 'string', 'max:255'],
        ];
    }

    /**
     * A booking for today cannot start at a time that has already passed.
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->hasAny(['date', 'start_time'])) {
                    return;
                }

                $start = Carbon::parse("{$this->input('date')} {$this->input('start_time')}");

                if ($start->isPast()) {
                    $validator->errors()->add('start_time', __('The start time has already passed.'));
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'user_id' => __('requester'),
            'date' => __('date'),
            'start_time' => __('start time'),
            'end_time' => __('end time'),
        ];
    }
}

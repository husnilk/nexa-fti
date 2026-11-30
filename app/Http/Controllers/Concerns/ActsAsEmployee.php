<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

trait ActsAsEmployee
{
    /**
     * The employee record of the signed-in user, when they have one.
     */
    protected function actingEmployeeId(Request $request): ?string
    {
        return $request->user()?->employee()->value('id');
    }

    /**
     * The signed-in user's employee record, for records that must name the
     * employee who made them. Accounts without one get a validation error on
     * the given field instead of a database error.
     *
     * @throws ValidationException
     */
    protected function requireActingEmployeeId(Request $request, string $field): string
    {
        return $this->actingEmployeeId($request) ?? throw ValidationException::withMessages([
            $field => __('Your account is not linked to an employee record.'),
        ]);
    }

    /**
     * Who approved a budget or expense and when. Moving to approved stamps the
     * signed-in employee and the time; leaving approved clears both.
     *
     * @return array{approved_by: ?string, approved_at: mixed}
     */
    protected function approvalStamp(Request $request, string $status, ?Model $record = null): array
    {
        if ($status !== 'approved') {
            return ['approved_by' => null, 'approved_at' => null];
        }

        if ($record?->status === 'approved') {
            return ['approved_by' => $record->approved_by, 'approved_at' => $record->approved_at];
        }

        return ['approved_by' => $this->actingEmployeeId($request), 'approved_at' => now()];
    }
}

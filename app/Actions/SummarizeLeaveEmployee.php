<?php

namespace App\Actions;

use App\Models\Employee;
use App\Models\EmployeePositionHistory;
use Illuminate\Support\Collection;

/**
 * The employee details a leave request shows: name, NIP, current positions,
 * organization, latest rank and length of service.
 */
class SummarizeLeaveEmployee
{
    /**
     * @return array{name: string, emp_number: ?string, positions: Collection<int, string>, organization: ?string, rank: ?string, join_date: ?string, service: array{years: int, months: int}|null, is_lecturer: bool}
     */
    public function handle(Employee $employee): array
    {
        $employee->load([
            'organization:id,name',
            'staff.position:id,name',
            'lecturer.functionalPosition:id,name',
            'rankHistories.rank:id,code,name',
            'positionHistories.position:id,name',
        ]);
        $today = today();

        $positions = $employee->positionHistories
            ->toBase()
            ->filter(fn (EmployeePositionHistory $history): bool => ($history->start_date === null || $history->start_date->lessThanOrEqualTo($today))
                && ($history->end_date === null || $history->end_date->greaterThanOrEqualTo($today)))
            ->map(fn (EmployeePositionHistory $history): ?string => $history->position?->name)
            ->prepend($employee->lecturer?->functionalPosition?->name ?? $employee->staff?->position?->name)
            ->filter()
            ->unique()
            ->values();

        $rank = $employee->rankHistories->first()?->rank;
        $service = $employee->join_date?->diff($today);

        return [
            'name' => $employee->name,
            'emp_number' => $employee->emp_number,
            'positions' => $positions,
            'organization' => $employee->organization?->name,
            'rank' => $rank ? trim("{$rank->code} {$rank->name}") : null,
            'join_date' => $employee->join_date?->toDateString(),
            'service' => $service ? ['years' => $service->y, 'months' => $service->m] : null,
            'is_lecturer' => $employee->lecturer !== null,
        ];
    }
}

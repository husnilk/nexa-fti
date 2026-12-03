<?php

namespace App\Actions;

use App\Models\OvertimeRequestMember;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * The monthly overtime recap. Only completed overtime counts, by the actual
 * hours each member reported. The overtime date decides whether it falls on a
 * working day or a day off (weekend, holiday or cuti bersama).
 */
class BuildOvertimeRecap
{
    public function __construct(private CheckOvertimeSchedule $schedule) {}

    /**
     * One row per employee who worked overtime in the month, by name: the
     * requests, the distinct days and the hours on working days and days off.
     *
     * @return Collection<int, array{id: string, name: string, emp_number: ?string, request_count: int, workday_days: int, workday_hours: float, day_off_days: int, day_off_hours: float}>
     */
    public function recap(int $year, int $month): Collection
    {
        return $this->entries($year, $month)
            ->groupBy(fn (array $entry): string => $entry['member']->employee_id)
            ->map(function (Collection $entries): array {
                $employee = $entries->first()['member']->employee;
                [$dayOff, $workday] = $entries->partition(fn (array $entry): bool => $entry['is_day_off']);

                return [
                    'id' => $employee->id,
                    'name' => $employee->name,
                    'emp_number' => $employee->emp_number,
                    'request_count' => $entries->pluck('member.overtime_request_id')->unique()->count(),
                    'workday_days' => $workday->pluck('date')->unique()->count(),
                    'workday_hours' => round($workday->sum('hours'), 2),
                    'day_off_days' => $dayOff->pluck('date')->unique()->count(),
                    'day_off_hours' => round($dayOff->sum('hours'), 2),
                ];
            })
            ->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();
    }

    /**
     * Each completed overtime a member worked in the month, by date then
     * employee name.
     *
     * @return Collection<int, array{member: OvertimeRequestMember, date: string, is_day_off: bool, hours: float}>
     */
    public function entries(int $year, int $month): Collection
    {
        $start = CarbonImmutable::create($year, $month, 1);
        $end = $start->endOfMonth();
        $daysOff = array_flip($this->schedule->daysOff($start, $end));

        return OvertimeRequestMember::query()
            ->with(['employee:id,name,emp_number', 'overtimeRequest:id,request_number,title,request_date'])
            ->whereNotNull('actual_hours')
            ->whereHas('employee')
            ->whereHas('overtimeRequest', fn (Builder $query) => $query
                ->where('status', 'completed')
                ->whereDate('request_date', '>=', $start->toDateString())
                ->whereDate('request_date', '<=', $end->toDateString()))
            ->get()
            ->map(function (OvertimeRequestMember $member) use ($daysOff): array {
                $date = CarbonImmutable::parse($member->overtimeRequest->request_date)->toDateString();

                return [
                    'member' => $member,
                    'date' => $date,
                    'is_day_off' => isset($daysOff[$date]),
                    'hours' => (float) $member->actual_hours,
                ];
            })
            ->sortBy([
                ['date', 'asc'],
                fn (array $a, array $b): int => strnatcasecmp($a['member']->employee->name, $b['member']->employee->name),
            ])
            ->values();
    }
}

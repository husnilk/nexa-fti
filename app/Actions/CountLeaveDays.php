<?php

namespace App\Actions;

use App\Models\Holiday;
use App\Models\LeaveType;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;
use DateTimeInterface;

/**
 * The number of days a leave from start to end (both included) takes.
 *
 * A leave counted in days uses working days: Saturdays, Sundays, holidays and
 * cuti bersama are left out, as leave is granted in hari kerja (Peraturan BKN
 * 24/2017). A leave counted in months, such as cuti besar or cuti melahirkan,
 * runs through the calendar, so every day counts.
 */
class CountLeaveDays
{
    public function handle(LeaveType $leaveType, DateTimeInterface|string $start, DateTimeInterface|string $end): int
    {
        return count($this->dates($leaveType, $start, $end));
    }

    /**
     * The dates, as Y-m-d strings, that a leave from start to end takes.
     *
     * @return list<string>
     */
    public function dates(LeaveType $leaveType, DateTimeInterface|string $start, DateTimeInterface|string $end): array
    {
        $start = CarbonImmutable::parse($start)->startOfDay();
        $end = CarbonImmutable::parse($end)->startOfDay();

        if ($end->lessThan($start)) {
            return [];
        }

        $countsCalendarDays = $leaveType->unit_quota === LeaveType::UNIT_MONTHS;

        $closed = $countsCalendarDays ? collect() : Holiday::query()
            ->whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->pluck('date')
            ->map(fn ($date): string => CarbonImmutable::parse($date)->toDateString())
            ->flip();

        $dates = [];

        foreach (CarbonPeriod::create($start, $end) as $day) {
            if ($countsCalendarDays || (! $day->isWeekend() && ! $closed->has($day->toDateString()))) {
                $dates[] = $day->toDateString();
            }
        }

        return $dates;
    }
}

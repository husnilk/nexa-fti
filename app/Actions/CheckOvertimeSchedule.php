<?php

namespace App\Actions;

use App\Models\Holiday;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;
use DateTimeInterface;
use Illuminate\Validation\ValidationException;

/**
 * The schedule rules overtime has to follow (config/overtime.php): it may not
 * overlap office hours, and it lasts at least the minimum and at most the
 * maximum for its day: shorter on a working day than on a weekend or holiday.
 * The overtime date, the day it starts, decides which maximum applies.
 */
class CheckOvertimeSchedule
{
    /**
     * Throw a validation error when the planned period breaks the rules.
     *
     * @param  array<int, array{planned_hours?: mixed}>  $members
     *
     * @throws ValidationException
     */
    public function handle(CarbonImmutable $start, CarbonImmutable $end, array $members = []): void
    {
        $errors = $this->errors($start, $end);

        $duration = $this->hours($start, $end);

        foreach ($members as $index => $member) {
            if (is_numeric($member['planned_hours'] ?? null) && (float) $member['planned_hours'] > $duration) {
                $errors["members.{$index}.planned_hours"] = __('Planned hours cannot be longer than the overtime duration (:hours hours).', [
                    'hours' => $this->formatHours($duration),
                ]);
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }

    /**
     * The rule each part of the planned period breaks, keyed by the field.
     *
     * @return array<string, string>
     */
    public function errors(CarbonImmutable $start, CarbonImmutable $end): array
    {
        $errors = [];

        $overlapped = $this->overlappedOfficeHours($start, $end);

        if ($overlapped !== null) {
            $errors['planned_start_time'] = __('Overtime cannot be held during office hours (:start–:end on :day).', [
                'start' => $overlapped[0],
                'end' => $overlapped[1],
                'day' => $overlapped[2],
            ]);
        }

        $isDayOff = $this->isDayOff($start);
        $hours = $this->hours($start, $end);
        $minHours = (float) config('overtime.min_hours');
        $maxHours = $this->maxHours($isDayOff);

        if ($hours < $minHours || $hours > $maxHours) {
            $errors['planned_end_time'] = __($isDayOff
                ? 'Overtime on a weekend or holiday must last between :min and :max hours.'
                : 'Overtime on a working day must last between :min and :max hours.', [
                    'min' => $this->formatHours($minHours),
                    'max' => $this->formatHours($maxHours),
                ]);
        }

        return $errors;
    }

    /** Whether the date is a weekend, a holiday or a cuti bersama day. */
    public function isDayOff(DateTimeInterface|string $date): bool
    {
        $date = CarbonImmutable::parse($date);

        return $this->officeHours($date) === null
            || Holiday::query()->whereDate('date', $date->toDateString())->exists();
    }

    /**
     * The days off, as Y-m-d strings, from one date to another (both
     * included): weekends, holidays and cuti bersama days.
     *
     * @return list<string>
     */
    public function daysOff(DateTimeInterface|string $from, DateTimeInterface|string $to): array
    {
        $from = CarbonImmutable::parse($from)->startOfDay();
        $to = CarbonImmutable::parse($to)->startOfDay();

        $holidays = Holiday::query()
            ->whereDate('date', '>=', $from->toDateString())
            ->whereDate('date', '<=', $to->toDateString())
            ->pluck('date')
            ->map(fn ($date): string => CarbonImmutable::parse($date)->toDateString())
            ->flip();

        $daysOff = [];

        foreach (CarbonPeriod::create($from, $to) as $day) {
            $day = CarbonImmutable::instance($day);

            if ($this->officeHours($day) === null || $holidays->has($day->toDateString())) {
                $daysOff[] = $day->toDateString();
            }
        }

        return $daysOff;
    }

    /** The longest overtime, in hours, on a working day or a day off. */
    public function maxHours(bool $isDayOff): float
    {
        return (float) config($isDayOff ? 'overtime.max_hours.day_off' : 'overtime.max_hours.workday');
    }

    /**
     * The rules the request form shows and checks as the employee types,
     * with the holidays from the given date on.
     *
     * @return array{officeHours: array<int, array{0: string, 1: string}>, minHours: float, maxHoursWorkday: float, maxHoursDayOff: float, holidays: array<int, array{date: string, name: string}>}
     */
    public function rules(DateTimeInterface|string $from): array
    {
        return [
            'officeHours' => config('overtime.office_hours'),
            'minHours' => (float) config('overtime.min_hours'),
            'maxHoursWorkday' => $this->maxHours(false),
            'maxHoursDayOff' => $this->maxHours(true),
            'holidays' => Holiday::query()
                ->whereDate('date', '>=', CarbonImmutable::parse($from)->toDateString())
                ->orderBy('date')
                ->get(['date', 'name'])
                ->map(fn (Holiday $holiday): array => [
                    'date' => $holiday->date->toDateString(),
                    'name' => $holiday->name,
                ])
                ->all(),
        ];
    }

    /**
     * The office hours of the first working day the period overlaps, as
     * [start, end, date], or null when it overlaps none.
     *
     * @return array{0: string, 1: string, 2: string}|null
     */
    private function overlappedOfficeHours(CarbonImmutable $start, CarbonImmutable $end): ?array
    {
        foreach (CarbonPeriod::create($start->startOfDay(), $end->startOfDay()) as $day) {
            $day = CarbonImmutable::instance($day);
            $officeHours = $this->officeHours($day);

            if ($officeHours === null || $this->isDayOff($day)) {
                continue;
            }

            $officeStart = CarbonImmutable::parse("{$day->toDateString()} {$officeHours[0]}");
            $officeEnd = CarbonImmutable::parse("{$day->toDateString()} {$officeHours[1]}");

            if ($start->lessThan($officeEnd) && $end->greaterThan($officeStart)) {
                return [$officeHours[0], $officeHours[1], $day->translatedFormat('l, j F Y')];
            }
        }

        return null;
    }

    /**
     * The configured office hours of the date's weekday, or null on a weekday
     * without office hours.
     *
     * @return array{0: string, 1: string}|null
     */
    private function officeHours(CarbonImmutable $date): ?array
    {
        return config('overtime.office_hours')[$date->isoWeekday()] ?? null;
    }

    private function hours(CarbonImmutable $start, CarbonImmutable $end): float
    {
        return $start->diffInMinutes($end) / 60;
    }

    private function formatHours(float $hours): string
    {
        return rtrim(rtrim(number_format($hours, 1, '.', ''), '0'), '.');
    }
}

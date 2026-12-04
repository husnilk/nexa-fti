import { parseLocalDate } from '@/pages/employee-attendances/components/attendance-utils';
import type { ClosedDay, LeaveQuotaUnit } from '@/types/leave';

export type LeaveDayCount = {
    /** The days the request takes; what the server stores as total days. */
    total: number;
    /** Calendar days from start to end, both included. */
    calendarDays: number;
    weekendDays: number;
    holidays: ClosedDay[];
    collectiveLeave: ClosedDay[];
};

/** `YYYY-MM-DD` of a local date. */
export function toIsoDate(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Count a leave the way the server does (App\Actions\CountLeaveDays): leave
 * counted in days takes working days only, leaving out weekends, holidays and
 * cuti bersama; leave counted in months takes every calendar day. Null while
 * the range is incomplete or ends before it starts.
 */
export function countLeaveDays(
    start: string,
    end: string,
    unit: LeaveQuotaUnit,
    closedDays: ClosedDay[],
): LeaveDayCount | null {
    if (!start || !end) {
        return null;
    }

    const from = parseLocalDate(start);
    const to = parseLocalDate(end);

    if (to < from) {
        return null;
    }

    const closed = new Map(
        closedDays.map((day) => [day.date.slice(0, 10), day]),
    );
    const count: LeaveDayCount = {
        total: 0,
        calendarDays: 0,
        weekendDays: 0,
        holidays: [],
        collectiveLeave: [],
    };

    for (
        const day = new Date(from);
        day <= to;
        day.setDate(day.getDate() + 1)
    ) {
        count.calendarDays++;

        const weekday = day.getDay();

        if (weekday === 0 || weekday === 6) {
            count.weekendDays++;
            continue;
        }

        const closedDay = closed.get(toIsoDate(day));

        if (closedDay) {
            if (closedDay.is_collective_leave) {
                count.collectiveLeave.push(closedDay);
            } else {
                count.holidays.push(closedDay);
            }

            continue;
        }

        count.total++;
    }

    if (unit === 'MONTHS') {
        count.total = count.calendarDays;
    }

    return count;
}

/**
 * The last day a leave of `months` months starting on `start` may run to,
 * like Carbon's addMonthsNoOverflow()->subDay().
 */
export function lastDayOfMonths(start: string, months: number): string {
    const from = parseLocalDate(start);
    const targetMonth = from.getMonth() + months;
    const lastDayOfTarget = new Date(
        from.getFullYear(),
        targetMonth + 1,
        0,
    ).getDate();
    const end = new Date(
        from.getFullYear(),
        targetMonth,
        Math.min(from.getDate(), lastDayOfTarget),
    );

    end.setDate(end.getDate() - 1);

    return toIsoDate(end);
}

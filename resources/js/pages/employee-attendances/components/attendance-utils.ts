import { intlLocale } from '@/lib/i18n';
import type { AttendanceStatus } from '@/types/hr';

/** Every attendance status, in the order the form and reports list them. */
export const attendanceStatuses: AttendanceStatus[] = [
    'present',
    'absent',
    'leave',
    'overtime',
    'holiday',
];

/** Untranslated labels; pass them through `__()` when rendering. */
export const attendanceStatusLabels: Record<AttendanceStatus, string> = {
    present: 'Present',
    absent: 'Absent',
    leave: 'Leave',
    overtime: 'Overtime',
    holiday: 'Holiday',
};

/** Whether the status records working hours (check in/out). */
export function recordsWorkHours(status: AttendanceStatus): boolean {
    return status === 'present' || status === 'overtime';
}

/**
 * The `HH:MM` of a stored datetime. Read from the string itself so the wall-clock
 * time the record was saved with is shown, whatever the browser's time zone.
 */
export function timeOf(dateTime: string | null): string {
    if (!dateTime) {
        return '';
    }

    const match = dateTime.match(/[T ](\d{2}:\d{2})/);

    return match ? match[1] : '';
}

/** The `YYYY-MM-DD` part of a date or datetime. */
export function dateOf(value: string): string {
    return value.slice(0, 10);
}

/** Parse `YYYY-MM-DD` as a local date, so it does not shift by time zone. */
export function parseLocalDate(date: string): Date {
    const [year, month, day] = dateOf(date).split('-').map(Number);

    return new Date(year, month - 1, day);
}

export function formatAttendanceDate(
    date: string,
    options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
    return new Intl.DateTimeFormat(intlLocale(), options).format(
        parseLocalDate(date),
    );
}

/** Minutes between two stored datetimes, or null when either is missing. */
export function minutesBetween(
    start: string | null,
    end: string | null,
): number | null {
    const from = timeOf(start);
    const to = timeOf(end);

    if (!from || !to) {
        return null;
    }

    const [fromHours, fromMinutes] = from.split(':').map(Number);
    const [toHours, toMinutes] = to.split(':').map(Number);
    const minutes = toHours * 60 + toMinutes - (fromHours * 60 + fromMinutes);

    return minutes >= 0 ? minutes : null;
}

/** e.g. "7h 30m". */
export function formatDuration(minutes: number | null): string {
    if (minutes === null) {
        return '—';
    }

    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

/** Today in the browser's time zone, as `YYYY-MM-DD`. */
export function todayString(): string {
    const now = new Date();

    return [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0'),
    ].join('-');
}

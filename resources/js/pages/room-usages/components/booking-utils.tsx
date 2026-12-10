import { Badge } from '@/components/ui/badge';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { RoomUsageStatus } from '@/types';

export const bookingStatusLabels: Record<RoomUsageStatus, string> = {
    requested: 'Requested',
    approved: 'Approved',
    rejected: 'Rejected',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

const styles: Record<RoomUsageStatus, { badge: string; dot: string }> = {
    requested: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    approved: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    rejected: {
        badge: 'border-destructive/20 bg-destructive/10 text-destructive',
        dot: 'bg-destructive',
    },
    completed: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    cancelled: {
        badge: 'text-muted-foreground',
        dot: 'bg-muted-foreground/50',
    },
};

/** A booking's status in the outlined, dotted badge the employee pages use. */
export function BookingStatusBadge({ status }: { status: RoomUsageStatus }) {
    const style = styles[status] ?? styles.cancelled;

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(bookingStatusLabels[status] ?? status)}
        </Badge>
    );
}

const dayFormatter = new Intl.DateTimeFormat(intlLocale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
});

/** A "YYYY-MM-DD" date as a local date, not shifted by the time zone. */
export function parseBookingDate(value: string): Date {
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);

    return new Date(year, month - 1, day);
}

/** "Mon, 1 Dec 2026" for a booking's date. */
export function formatBookingDay(value: string): string {
    return dayFormatter.format(parseBookingDate(value));
}

/** "09:00" from a stored "09:00" or "09:00:00". */
export function formatClock(value: string): string {
    return value.slice(0, 5);
}

/** "09:00 – 11:00" for a booking's hours. */
export function formatBookingTime(start: string, end: string): string {
    return `${formatClock(start)} – ${formatClock(end)}`;
}

/** Minutes since midnight of an "HH:MM" time, or null when it is empty. */
export function clockMinutes(value: string): number | null {
    const match = /^(\d{2}):(\d{2})/.exec(value);

    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Length of a booking, e.g. "2 hr 30 min". */
export function formatBookingLength(start: string, end: string): string {
    const minutes = Math.max(
        0,
        (clockMinutes(end) ?? 0) - (clockMinutes(start) ?? 0),
    );

    return formatMinutes(minutes);
}

/** A number of minutes as "45 min", "2 hr" or "2 hr 30 min". */
export function formatMinutes(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    if (hours === 0) {
        return __(':minutes min', { minutes: rest });
    }

    return rest === 0
        ? __(':hours hr', { hours })
        : __(':hours hr :minutes min', { hours, minutes: rest });
}

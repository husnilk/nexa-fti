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
const timeFormatter = new Intl.DateTimeFormat(intlLocale(), {
    hour: '2-digit',
    minute: '2-digit',
});

/** "Mon, 1 Dec 2026" for a booking's start. */
export function formatBookingDay(value: string): string {
    return dayFormatter.format(new Date(value));
}

/**
 * "09:00 – 11:00" for a booking on one day, or the end's date as well when it
 * runs past midnight.
 */
export function formatBookingTime(start: string, end: string): string {
    const from = new Date(start);
    const to = new Date(end);
    const sameDay = from.toDateString() === to.toDateString();

    return sameDay
        ? `${timeFormatter.format(from)} – ${timeFormatter.format(to)}`
        : `${timeFormatter.format(from)} – ${dayFormatter.format(to)} ${timeFormatter.format(to)}`;
}

/** Length of a booking, e.g. "2h 30m". */
export function formatBookingLength(start: string, end: string): string {
    const minutes = Math.max(
        0,
        Math.round(
            (new Date(end).getTime() - new Date(start).getTime()) / 60000,
        ),
    );
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    if (hours === 0) {
        return __(':minutes min', { minutes: rest });
    }

    return rest === 0
        ? __(':hours hr', { hours })
        : __(':hours hr :minutes min', { hours, minutes: rest });
}

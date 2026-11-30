import { Badge } from '@/components/ui/badge';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import type {
    DeliveryMode,
    Event,
    EventStaff,
    EventStatus,
    EventType,
    RegistrationStatus,
} from '@/types';

/** Untranslated labels; pass them through `__()` when rendering. */
export const eventStatusLabels: Record<EventStatus, string> = {
    draft: 'Draft',
    published: 'Published',
    ongoing: 'Ongoing',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

export const eventStatuses = Object.keys(eventStatusLabels) as EventStatus[];

export const eventTypeLabels: Record<EventType, string> = {
    seminar: 'Seminar',
    workshop: 'Workshop',
    training: 'Training',
    conference: 'Conference',
    webinar: 'Webinar',
    other: 'Other',
};

export const eventTypes = Object.keys(eventTypeLabels) as EventType[];

export const deliveryModeLabels: Record<DeliveryMode, string> = {
    offline: 'Offline',
    online: 'Online',
    hybrid: 'Hybrid',
};

export const deliveryModes = Object.keys(deliveryModeLabels) as DeliveryMode[];

export const registrationStatusLabels: Record<RegistrationStatus, string> = {
    registered: 'Registered',
    attended: 'Attended',
    no_show: 'No Show',
    cancelled: 'Cancelled',
};

export const registrationStatuses = Object.keys(
    registrationStatusLabels,
) as RegistrationStatus[];

const tones = {
    muted: {
        badge: 'border-border bg-muted text-muted-foreground',
        dot: 'bg-muted-foreground',
    },
    primary: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    sky: {
        badge: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-400',
        dot: 'bg-sky-500',
    },
    emerald: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    amber: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    rose: {
        badge: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400',
        dot: 'bg-rose-500',
    },
};

type Tone = keyof typeof tones;

/** The outlined, dotted badge the employee pages use. */
function DotBadge({ tone, label }: { tone: Tone; label: string }) {
    const style = tones[tone];

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {label}
        </Badge>
    );
}

const eventStatusTones: Record<EventStatus, Tone> = {
    draft: 'muted',
    published: 'primary',
    ongoing: 'sky',
    completed: 'emerald',
    cancelled: 'rose',
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
    return (
        <DotBadge
            tone={eventStatusTones[status] ?? 'muted'}
            label={__(eventStatusLabels[status] ?? status)}
        />
    );
}

const registrationTones: Record<RegistrationStatus, Tone> = {
    registered: 'primary',
    attended: 'emerald',
    no_show: 'amber',
    cancelled: 'rose',
};

export function RegistrationStatusBadge({
    status,
}: {
    status: RegistrationStatus;
}) {
    return (
        <DotBadge
            tone={registrationTones[status] ?? 'muted'}
            label={__(registrationStatusLabels[status] ?? status)}
        />
    );
}

/** `HH:MM` from a stored `HH:MM:SS` time. */
export function timeOfDay(time: string | null): string {
    return time ? time.slice(0, 5) : '';
}

/** "12 Mar 2026" or "12 Mar 2026 – 14 Mar 2026", without times. */
export function formatEventDates(
    event: Pick<Event, 'start_date' | 'end_date'>,
) {
    const start = formatAttendanceDate(event.start_date);
    const end = formatAttendanceDate(event.end_date);

    return start === end ? start : `${start} – ${end}`;
}

/** "09:00 – 12:00", or an empty string when no times are set. */
export function formatEventTimes(
    event: Pick<Event, 'start_time' | 'end_time'>,
): string {
    return [timeOfDay(event.start_time), timeOfDay(event.end_time)]
        .filter(Boolean)
        .join(' – ');
}

/** A stored datetime in the reader's locale, e.g. "12 Mar 2026, 17.00". */
export function formatDateTime(value: string | null): string {
    return value
        ? new Intl.DateTimeFormat(intlLocale(), {
              dateStyle: 'medium',
              timeStyle: 'short',
          }).format(new Date(value))
        : '—';
}

/** The organizer or publisher when the relation was loaded. */
export function staffOf(value: EventStaff | string | null): EventStaff | null {
    return value && typeof value === 'object' ? value : null;
}

/** Where the event takes place: the venue, the platform, or both. */
export function eventLocation(
    event: Pick<Event, 'delivery_mode' | 'venue' | 'online_platform'>,
): string {
    const parts =
        event.delivery_mode === 'offline'
            ? [event.venue]
            : event.delivery_mode === 'online'
              ? [event.online_platform]
              : [event.venue, event.online_platform];

    return parts.filter(Boolean).join(' · ');
}

import { X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import type {
    MeetingActionStatus,
    MeetingAttendanceStatus,
    MeetingDocumentType,
    MeetingEmployee,
    MeetingGuestRole,
    MeetingParticipantRole,
    MeetingRefreshmentStatus,
    MeetingStatus,
    MeetingType,
} from '@/types';

/* Untranslated labels; pass them through `__()` when rendering. */

export const meetingStatusLabels: Record<MeetingStatus, string> = {
    draft: 'Draft',
    scheduled: 'Scheduled',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

export const meetingTypeLabels: Record<MeetingType, string> = {
    offline: 'Offline',
    online: 'Online',
    hybrid: 'Hybrid',
};

export const participantRoleLabels: Record<MeetingParticipantRole, string> = {
    participant: 'Participant',
    moderator: 'Moderator',
    speaker: 'Speaker',
    note_taker: 'Note Taker',
};

export const guestRoleLabels: Record<MeetingGuestRole, string> = {
    participant: 'Participant',
    speaker: 'Speaker',
    guest: 'Guest',
};

export const attendanceLabels: Record<MeetingAttendanceStatus, string> = {
    invited: 'Invited',
    attended: 'Attended',
    absent: 'Absent',
};

export const documentTypeLabels: Record<MeetingDocumentType, string> = {
    photo: 'Photo',
    minutes: 'Minutes',
    presentation: 'Presentation',
    recording: 'Recording',
    attendance: 'Attendance Sheet',
    other: 'Other',
};

export const refreshmentStatusLabels: Record<MeetingRefreshmentStatus, string> =
    {
        draft: 'Draft',
        pending: 'Pending',
        approved: 'Approved',
        rejected: 'Rejected',
        fulfilled: 'Fulfilled',
    };

export const actionStatusLabels: Record<MeetingActionStatus, string> = {
    open: 'Open',
    in_progress: 'In Progress',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

/** The keys of a label map, in the order they were declared. */
export function keysOf<T extends string>(labels: Record<T, string>): T[] {
    return Object.keys(labels) as T[];
}

type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

const toneStyles: Record<Tone, { badge: string; dot: string }> = {
    neutral: {
        badge: 'border-border bg-muted/50 text-muted-foreground',
        dot: 'bg-muted-foreground/60',
    },
    primary: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    success: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    warning: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    danger: {
        badge: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400',
        dot: 'bg-rose-500',
    },
};

/** An outlined, dotted badge in the style the employee pages use. */
export function ToneBadge({ tone, label }: { tone: Tone; label: string }) {
    const style = toneStyles[tone];

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium whitespace-nowrap', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {label}
        </Badge>
    );
}

const meetingStatusTones: Record<MeetingStatus, Tone> = {
    draft: 'neutral',
    scheduled: 'primary',
    completed: 'success',
    cancelled: 'danger',
};

export function MeetingStatusBadge({ status }: { status: MeetingStatus }) {
    return (
        <ToneBadge
            tone={meetingStatusTones[status] ?? 'neutral'}
            label={__(meetingStatusLabels[status] ?? status)}
        />
    );
}

const attendanceTones: Record<MeetingAttendanceStatus, Tone> = {
    invited: 'neutral',
    attended: 'success',
    absent: 'danger',
};

export function AttendanceBadge({
    status,
}: {
    status: MeetingAttendanceStatus;
}) {
    return (
        <ToneBadge
            tone={attendanceTones[status] ?? 'neutral'}
            label={__(attendanceLabels[status] ?? status)}
        />
    );
}

const refreshmentTones: Record<MeetingRefreshmentStatus, Tone> = {
    draft: 'neutral',
    pending: 'warning',
    approved: 'primary',
    rejected: 'danger',
    fulfilled: 'success',
};

export function RefreshmentStatusBadge({
    status,
}: {
    status: MeetingRefreshmentStatus;
}) {
    return (
        <ToneBadge
            tone={refreshmentTones[status] ?? 'neutral'}
            label={__(refreshmentStatusLabels[status] ?? status)}
        />
    );
}

const actionTones: Record<MeetingActionStatus, Tone> = {
    open: 'warning',
    in_progress: 'primary',
    completed: 'success',
    cancelled: 'neutral',
};

export function ActionStatusBadge({ status }: { status: MeetingActionStatus }) {
    return (
        <ToneBadge
            tone={actionTones[status] ?? 'neutral'}
            label={__(actionStatusLabels[status] ?? status)}
        />
    );
}

/** "09:00" from a stored "09:00:00". */
export function shortTime(time: string | null | undefined): string {
    return time ? time.slice(0, 5) : '';
}

/** "09:00 – 11:00". */
export function formatTimeRange(start: string, end: string): string {
    return `${shortTime(start)} – ${shortTime(end)}`;
}

/**
 * A stored timestamp, which arrives either as Unix seconds (timestamp casts)
 * or as a date string, shown as a date and time.
 */
export function formatTimestamp(value: number | string | null): string {
    if (value === null || value === '') {
        return '—';
    }

    const date =
        typeof value === 'number' ? new Date(value * 1000) : new Date(value);

    return new Intl.DateTimeFormat(intlLocale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(date);
}

/** The `YYYY-MM-DDTHH:MM` a datetime-local input expects. */
export function toDateTimeInput(value: string | null): string {
    return value ? value.replace(' ', 'T').slice(0, 16) : '';
}

/** Pick an employee, or leave the choice empty when none applies. */
export function OptionalEmployeePicker({
    id,
    employees,
    value,
    onChange,
}: {
    id?: string;
    employees: MeetingEmployee[];
    value: string;
    onChange: (employeeId: string) => void;
}) {
    return (
        <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
                <PersonCombobox
                    id={id}
                    people={employees}
                    value={value}
                    onChange={onChange}
                />
            </div>
            {value !== '' && (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={__('Clear')}
                    onClick={() => onChange('')}
                    className="size-9 shrink-0 cursor-pointer text-muted-foreground"
                >
                    <X className="size-4" />
                </Button>
            )}
        </div>
    );
}

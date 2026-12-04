import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { AttendanceStatus } from '@/types/hr';
import { attendanceStatusLabels } from './attendance-utils';

const styles: Record<
    AttendanceStatus | 'not_logged',
    { badge: string; dot: string }
> = {
    present: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    overtime: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    leave: {
        badge: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-400',
        dot: 'bg-sky-500',
    },
    absent: {
        badge: 'border-destructive/20 bg-destructive/10 text-destructive',
        dot: 'bg-destructive',
    },
    holiday: {
        badge: 'text-muted-foreground',
        dot: 'bg-muted-foreground/50',
    },
    not_logged: {
        badge: 'border-dashed text-muted-foreground',
        dot: 'bg-muted-foreground/30',
    },
};

/** Attendance status in the same outlined, dotted badge as the employee status. */
export function AttendanceStatusBadge({
    status,
}: {
    status: AttendanceStatus | 'not_logged';
}) {
    const style = styles[status];

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {status === 'not_logged'
                ? __('Not Logged')
                : __(attendanceStatusLabels[status])}
        </Badge>
    );
}

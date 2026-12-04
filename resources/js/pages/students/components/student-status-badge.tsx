import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { studentStatusLabels } from '@/pages/students/components/student-utils';
import type { StudentStatus } from '@/types/student';

const tones: Record<StudentStatus, { badge: string; dot: string }> = {
    active: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    graduated: {
        badge: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-400',
        dot: 'bg-sky-500',
    },
    on_leave: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    withdrawn: {
        badge: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400',
        dot: 'bg-rose-500',
    },
    inactive: { badge: 'text-muted-foreground', dot: 'bg-muted-foreground/50' },
};

/** A student's status, styled like the employee status badge. */
export function StudentStatusBadge({ status }: { status: StudentStatus }) {
    const tone = tones[status] ?? tones.inactive;

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', tone.badge)}
        >
            <span className={cn('size-1.5 rounded-full', tone.dot)} />
            {studentStatusLabels[status] ?? status}
        </Badge>
    );
}

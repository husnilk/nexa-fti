import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { AssignmentPriority, AssignmentStatus } from '@/types/hr';

/** Untranslated labels; pass them through `__()` when rendering. */
export const assignmentStatusLabels: Record<AssignmentStatus, string> = {
    assigned: 'Assigned',
    in_progress: 'In Progress',
    delegated: 'Delegated',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

/** Untranslated labels; pass them through `__()` when rendering. */
export const assignmentPriorityLabels: Record<AssignmentPriority, string> = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
};

const statusStyles: Record<AssignmentStatus, { badge: string; dot: string }> = {
    assigned: {
        badge: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-400',
        dot: 'bg-sky-500',
    },
    in_progress: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    delegated: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    completed: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    cancelled: {
        badge: 'text-muted-foreground',
        dot: 'bg-muted-foreground/50',
    },
};

/** Assignment status in the outlined, dotted badge the employee pages use. */
export function AssignmentStatusBadge({
    status,
}: {
    status: AssignmentStatus;
}) {
    const style = statusStyles[status] ?? statusStyles.assigned;

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(assignmentStatusLabels[status] ?? status)}
        </Badge>
    );
}

/** Priority as plain text with a small level bar; only High is emphasised. */
export function AssignmentPriorityLabel({
    priority,
}: {
    priority: AssignmentPriority;
}) {
    const level = { low: 1, medium: 2, high: 3 }[priority] ?? 1;

    return (
        <span
            className={cn(
                'inline-flex items-center gap-2 text-sm',
                priority === 'high'
                    ? 'font-medium text-destructive'
                    : 'text-muted-foreground',
            )}
        >
            <span className="flex items-end gap-0.5" aria-hidden>
                {[1, 2, 3].map((bar) => (
                    <span
                        key={bar}
                        className={cn(
                            'w-1 rounded-sm',
                            bar === 1 ? 'h-1.5' : bar === 2 ? 'h-2.5' : 'h-3.5',
                            bar <= level
                                ? priority === 'high'
                                    ? 'bg-destructive'
                                    : 'bg-foreground/60'
                                : 'bg-muted-foreground/25',
                        )}
                    />
                ))}
            </span>
            {__(assignmentPriorityLabels[priority] ?? priority)}
        </span>
    );
}

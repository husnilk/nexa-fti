import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Every status a leave or overtime request, or one of its approvals, can have. */
export type RequestStatus =
    | 'draft'
    | 'pending'
    | 'approved'
    | 'rejected'
    | 'completed'
    | 'postponed'
    | 'modified'
    | 'cancelled';

const styles: Record<RequestStatus, { badge: string; dot: string }> = {
    draft: {
        badge: 'border-dashed text-muted-foreground',
        dot: 'bg-muted-foreground/40',
    },
    pending: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    approved: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    completed: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    rejected: {
        badge: 'border-destructive/20 bg-destructive/10 text-destructive',
        dot: 'bg-destructive',
    },
    postponed: {
        badge: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-400',
        dot: 'bg-orange-500',
    },
    modified: {
        badge: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-400',
        dot: 'bg-sky-500',
    },
    cancelled: {
        badge: 'text-muted-foreground',
        dot: 'bg-muted-foreground/50',
    },
};

/** Untranslated labels; pass them through `__()` when rendering. */
export const requestStatusLabels: Record<RequestStatus, string> = {
    draft: 'Draft',
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    completed: 'Completed',
    postponed: 'Postponed',
    modified: 'Approved with Changes',
    cancelled: 'Cancelled',
};

/**
 * A request's status as an outlined badge with a coloured dot, matching the
 * employee status badge.
 */
export function RequestStatusBadge({ status }: { status: RequestStatus }) {
    const style = styles[status] ?? styles.draft;

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(requestStatusLabels[status] ?? status)}
        </Badge>
    );
}

import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { MaintenanceStatus } from '@/types';

export const maintenanceStatusLabels: Record<MaintenanceStatus, string> = {
    reported: 'Reported',
    accepted: 'Accepted',
    in_progress: 'In Progress',
    resolved: 'Resolved',
    verified: 'Verified',
    rejected: 'Rejected',
};

const styles: Record<MaintenanceStatus, { badge: string; dot: string }> = {
    reported: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    accepted: {
        badge: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-400',
        dot: 'bg-sky-500',
    },
    in_progress: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    resolved: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    verified: {
        badge: 'border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
        dot: 'bg-emerald-600',
    },
    rejected: {
        badge: 'border-destructive/20 bg-destructive/10 text-destructive',
        dot: 'bg-destructive',
    },
};

/** A maintenance request's status in the outlined, dotted badge the employee pages use. */
export function MaintenanceStatusBadge({
    status,
}: {
    status: MaintenanceStatus;
}) {
    const style = styles[status] ?? styles.reported;

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(maintenanceStatusLabels[status] ?? status)}
        </Badge>
    );
}

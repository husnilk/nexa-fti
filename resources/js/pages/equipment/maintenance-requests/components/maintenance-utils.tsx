import { Badge } from '@/components/ui/badge';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type {
    EquipmentMaintenance,
    EquipmentMaintenancePriority,
    EquipmentMaintenanceStatus,
} from '@/types';

/* Untranslated labels; pass them through `__()` when rendering. */

export const maintenanceStatusLabels: Record<
    EquipmentMaintenanceStatus,
    string
> = {
    open: 'Open',
    in_progress: 'In Progress',
    resolved: 'Resolved',
    closed: 'Closed',
    rejected: 'Rejected',
};

export const maintenancePriorityLabels: Record<
    EquipmentMaintenancePriority,
    string
> = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
};

const statusStyles: Record<
    EquipmentMaintenanceStatus,
    { badge: string; dot: string }
> = {
    open: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    in_progress: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    resolved: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    closed: {
        badge: 'border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
        dot: 'bg-emerald-600',
    },
    rejected: {
        badge: 'border-destructive/20 bg-destructive/10 text-destructive',
        dot: 'bg-destructive',
    },
};

const priorityStyles: Record<EquipmentMaintenancePriority, string> = {
    low: 'text-muted-foreground',
    medium: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-400',
    high: 'border-destructive/20 bg-destructive/10 text-destructive',
};

/** A maintenance request's status in the outlined, dotted badge the employee pages use. */
export function MaintenanceStatusBadge({
    status,
}: {
    status: EquipmentMaintenanceStatus;
}) {
    const style = statusStyles[status] ?? statusStyles.open;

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

/** How urgent the reporter says the problem is. */
export function MaintenancePriorityBadge({
    priority,
}: {
    priority: EquipmentMaintenancePriority;
}) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'font-medium',
                priorityStyles[priority] ?? priorityStyles.low,
            )}
        >
            {__(maintenancePriorityLabels[priority] ?? priority)}
        </Badge>
    );
}

/** The brand and model of the equipment a request is about, when known. */
export function equipmentModelName(
    equipment: EquipmentMaintenance['equipment'],
): string | null {
    const model = equipment?.equipment_model;

    return model
        ? [model.brand, model.model_name].filter(Boolean).join(' ')
        : null;
}

const dateTimeFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
});

/** A date and time such as "30 Nov 2026, 09.15". */
export function formatDateTime(value: string): string {
    return dateTimeFormatter.format(new Date(value));
}

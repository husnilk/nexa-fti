import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type {
    EquipmentCondition,
    EquipmentModel,
    EquipmentStatus,
} from '@/types';

export const equipmentStatusLabels: Record<EquipmentStatus, string> = {
    available: 'Available',
    in_use: 'In Use',
    maintenance: 'Under Maintenance',
    disposed: 'Disposed',
};

export const equipmentConditionLabels: Record<EquipmentCondition, string> = {
    excellent: 'Excellent',
    good: 'Good',
    fair: 'Fair',
    damaged: 'Damaged',
    broken: 'Broken',
};

const statusStyles: Record<EquipmentStatus, { badge: string; dot: string }> = {
    available: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    in_use: {
        badge: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-400',
        dot: 'bg-sky-500',
    },
    maintenance: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    disposed: {
        badge: 'border-border bg-muted text-muted-foreground',
        dot: 'bg-muted-foreground',
    },
};

/** A unit's status in the outlined, dotted badge the employee pages use. */
export function EquipmentStatusBadge({ status }: { status: EquipmentStatus }) {
    const style = statusStyles[status] ?? statusStyles.disposed;

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium whitespace-nowrap', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(equipmentStatusLabels[status] ?? status)}
        </Badge>
    );
}

const conditionStyles: Record<EquipmentCondition, string> = {
    excellent: 'text-emerald-700 dark:text-emerald-400',
    good: 'text-foreground',
    fair: 'text-amber-700 dark:text-amber-400',
    damaged: 'text-red-700 dark:text-red-400',
    broken: 'text-red-700 dark:text-red-400',
};

/** A unit's physical condition as a plain outlined badge. */
export function EquipmentConditionBadge({
    condition,
}: {
    condition: EquipmentCondition;
}) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'font-normal whitespace-nowrap',
                conditionStyles[condition],
            )}
        >
            {__(equipmentConditionLabels[condition] ?? condition)}
        </Badge>
    );
}

/** "Lenovo ThinkPad T14", or just the model name when it has no brand. */
export function modelLabel(
    model?: Pick<EquipmentModel, 'brand' | 'model_name'> | null,
): string {
    if (!model) {
        return '—';
    }

    return [model.brand, model.model_name].filter(Boolean).join(' ');
}

/** A workflow status ("in_progress") as a plain outlined badge. */
export function RecordStatusBadge({ status }: { status: string }) {
    const label = status.replace(/_/g, ' ');

    return (
        <Badge
            variant="outline"
            className="font-normal whitespace-nowrap capitalize"
        >
            {__(label.charAt(0).toUpperCase() + label.slice(1))}
        </Badge>
    );
}

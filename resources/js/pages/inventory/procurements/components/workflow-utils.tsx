import { Badge } from '@/components/ui/badge';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type {
    AcademicPerson,
    InventoryPerson,
    InventoryProcurement,
    InventoryRequestStatus,
    ProcurementStatus,
} from '@/types';

/** Every status a procurement or a stock request can be in. */
export type WorkflowStatus = ProcurementStatus | InventoryRequestStatus;

/* Untranslated labels; pass them through `__()` when rendering. */

export const procurementStatusLabels: Record<ProcurementStatus, string> = {
    draft: 'Draft',
    submitted: 'Submitted',
    approved: 'Approved',
    rejected: 'Rejected',
};

export const inventoryRequestStatusLabels: Record<
    InventoryRequestStatus,
    string
> = {
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    fulfilled: 'Fulfilled',
};

const statusStyles: Record<WorkflowStatus, { badge: string; dot: string }> = {
    draft: {
        badge: 'border-dashed text-muted-foreground',
        dot: 'bg-muted-foreground/40',
    },
    submitted: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    pending: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    approved: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    fulfilled: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    rejected: {
        badge: 'border-destructive/20 bg-destructive/10 text-destructive',
        dot: 'bg-destructive',
    },
};

const statusLabels: Record<WorkflowStatus, string> = {
    ...procurementStatusLabels,
    ...inventoryRequestStatusLabels,
};

/** A procurement or request status as an outlined badge with a coloured dot. */
export function WorkflowStatusBadge({ status }: { status: WorkflowStatus }) {
    const style = statusStyles[status] ?? statusStyles.draft;

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(statusLabels[status] ?? status)}
        </Badge>
    );
}

/**
 * A relation the server sends under the same key as its id column: the person
 * once loaded, otherwise just the id.
 */
export function personOf(
    value: InventoryPerson | string | null | undefined,
): InventoryPerson | null {
    return value && typeof value === 'object' ? value : null;
}

/** Employees in the shape the person pickers expect. */
export function toPickerPeople(people: InventoryPerson[]): AcademicPerson[] {
    return people.map((person) => ({
        id: person.id,
        name: person.name,
        emp_number: person.emp_number ?? null,
    }));
}

/** A date and time such as "30 Nov 2026, 09.15", or an em dash. */
export function formatDateTime(value: string | null | undefined): string {
    if (!value) {
        return '—';
    }

    return new Date(value).toLocaleString(intlLocale(), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/** A whole number with thousands separators. */
export function formatQuantity(value: number | null | undefined): string {
    return new Intl.NumberFormat(intlLocale()).format(value ?? 0);
}

/** Whether a procurement can still be edited or withdrawn. */
export function isProcurementEditable(
    procurement: InventoryProcurement,
): boolean {
    return procurement.status === 'draft' || procurement.status === 'submitted';
}

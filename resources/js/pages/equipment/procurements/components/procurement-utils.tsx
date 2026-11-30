import { intlLocale } from '@/lib/i18n';
import type {
    EquipmentProcurementLine,
    EquipmentProcurementRecord,
    EquipmentProcurementStatus,
} from '@/types';

/** Every status a procurement can be in, in the order the filter lists them. */
export const procurementStatuses: EquipmentProcurementStatus[] = [
    'draft',
    'pending',
    'approved',
    'rejected',
    'completed',
    'cancelled',
];

/** Whether a procurement can still be edited or cancelled. */
export function isEditable(procurement: EquipmentProcurementRecord): boolean {
    return procurement.status === 'draft' || procurement.status === 'pending';
}

/** Whether a procurement can be deleted: nothing was approved or received for it. */
export function isDeletable(procurement: EquipmentProcurementRecord): boolean {
    return isEditable(procurement) || procurement.status === 'cancelled';
}

/** The estimated cost of one line: quantity times the estimated unit price. */
export function lineTotal(line: EquipmentProcurementLine): number {
    return line.quantity * Number(line.estimated_unit_price ?? 0);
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
export function formatQuantity(
    value: number | string | null | undefined,
): string {
    return new Intl.NumberFormat(intlLocale()).format(Number(value ?? 0));
}

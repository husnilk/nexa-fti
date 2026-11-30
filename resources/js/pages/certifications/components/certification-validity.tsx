import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import {
    dateOf,
    parseLocalDate,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';

export type Validity = 'valid' | 'expiring' | 'expired' | 'no_expiry';

/** Whether a certification is still valid, expiring within `expiringDays`, or expired. */
export function validityOf(
    expiryDate: string | null,
    expiringDays: number,
): Validity {
    if (!expiryDate) {
        return 'no_expiry';
    }

    const days = Math.round(
        (parseLocalDate(dateOf(expiryDate)).getTime() -
            parseLocalDate(todayString()).getTime()) /
            86_400_000,
    );

    if (days < 0) {
        return 'expired';
    }

    return days <= expiringDays ? 'expiring' : 'valid';
}

const styles: Record<Validity, { badge: string; dot: string; label: string }> =
    {
        valid: {
            badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
            dot: 'bg-emerald-500',
            label: 'Valid',
        },
        expiring: {
            badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
            dot: 'bg-amber-500',
            label: 'Expiring Soon',
        },
        expired: {
            badge: 'border-destructive/20 bg-destructive/10 text-destructive',
            dot: 'bg-destructive',
            label: 'Expired',
        },
        no_expiry: {
            badge: 'text-muted-foreground',
            dot: 'bg-muted-foreground/50',
            label: 'No Expiry',
        },
    };

/** Validity in the outlined, dotted badge the employee pages use. */
export function ValidityBadge({ validity }: { validity: Validity }) {
    const style = styles[validity];

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(style.label)}
        </Badge>
    );
}

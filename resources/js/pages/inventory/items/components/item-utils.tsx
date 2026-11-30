import { Package } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type StockLevel = 'ok' | 'low' | 'out';

/** Stock filter values the item and stock lists accept. */
export const stockFilters: { value: 'low' | 'out'; label: string }[] = [
    { value: 'low', label: 'Below minimum' },
    { value: 'out', label: 'Out of stock' },
];

/**
 * An item's stock level from its total across all warehouses: out when
 * nothing is left, low when below a minimum that has been set.
 */
export function stockLevelOf(total: number, minimum: number): StockLevel {
    if (total <= 0) {
        return 'out';
    }

    return minimum > 0 && total < minimum ? 'low' : 'ok';
}

const levelStyles: Record<
    StockLevel,
    { label: string; badge: string; dot: string }
> = {
    ok: {
        label: 'In stock',
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    low: {
        label: 'Low stock',
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    out: {
        label: 'Out of stock',
        badge: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400',
        dot: 'bg-red-500',
    },
};

/** A stock level in the outlined, dotted badge the employee pages use. */
export function StockLevelBadge({ level }: { level: StockLevel }) {
    const style = levelStyles[level];

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium whitespace-nowrap', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(style.label)}
        </Badge>
    );
}

const numberFormatter = new Intl.NumberFormat(intlLocale());

/** "1.250 pcs" in the current locale. */
export function formatQuantity(quantity: number, unit?: string | null): string {
    const amount = numberFormatter.format(quantity);

    return unit ? `${amount} ${unit}` : amount;
}

/** The item's picture, or a package icon when it has none. */
export function ItemThumbnail({
    pictureUrl,
    name,
    className,
}: {
    pictureUrl?: string | null;
    name: string;
    className?: string;
}) {
    return pictureUrl ? (
        <img
            src={pictureUrl}
            alt={name}
            className={cn(
                'size-10 shrink-0 rounded-md border object-cover',
                className,
            )}
        />
    ) : (
        <span
            className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary',
                className,
            )}
        >
            <Package className="size-1/2" />
        </span>
    );
}

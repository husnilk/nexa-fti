import { Link } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Parse a `YYYY-MM-DD` date as a local date, so it does not shift by time zone. */
export function parseDate(date: string): Date {
    const [year, month, day] = date.slice(0, 10).split('-').map(Number);

    return new Date(year, month - 1, day);
}

export function formatDate(
    date: string,
    options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' },
): string {
    return new Intl.DateTimeFormat(intlLocale(), options).format(
        parseDate(date),
    );
}

/** Whole days from `today` to `date`; negative when `date` has passed. */
export function daysUntil(date: string, today: string): number {
    return Math.round(
        (parseDate(date).getTime() - parseDate(today).getTime()) / 86_400_000,
    );
}

/** A full-width row in a section list that links somewhere, with a chevron. */
export function ListLink({
    href,
    children,
    className,
}: {
    href: InertiaLinkProps['href'];
    children: ReactNode;
    className?: string;
}) {
    return (
        <Link
            href={href}
            className={cn(
                'group flex items-center gap-3 px-6 py-3 transition-colors hover:bg-muted/50',
                className,
            )}
        >
            <div className="min-w-0 flex-1">{children}</div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-foreground" />
        </Link>
    );
}

/** Muted text shown in a section with nothing to list. */
export function SectionEmpty({ children }: { children: ReactNode }) {
    return (
        <p className="px-6 py-8 text-center text-sm text-muted-foreground">
            {children}
        </p>
    );
}

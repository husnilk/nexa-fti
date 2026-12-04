import { Badge } from '@/components/ui/badge';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { DocumentRevision, DocumentStatus } from '@/types';

export const documentStatusLabels: Record<DocumentStatus, string> = {
    draft: 'Draft',
    published: 'Published',
    archived: 'Archived',
};

const styles: Record<DocumentStatus, { badge: string; dot: string }> = {
    draft: {
        badge: 'border-dashed text-muted-foreground',
        dot: 'bg-muted-foreground/50',
    },
    published: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    archived: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
};

/** A document's publish status in the outlined, dotted badge the employee pages use. */
export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
    const style = styles[status];

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(documentStatusLabels[status])}
        </Badge>
    );
}

const monthFormatter = new Intl.DateTimeFormat(intlLocale(), {
    month: 'long',
});

/**
 * The date written on a revision's document, which may be only a year, a month
 * and year, or a full date; null when none was recorded.
 */
export function formatDocDate(revision: DocumentRevision): string | null {
    const { doc_date: day, doc_month: month, doc_year: year } = revision;

    if (!year) {
        return null;
    }

    if (!month) {
        return String(year);
    }

    const monthName = monthFormatter.format(new Date(year, month - 1, 1));

    return day ? `${day} ${monthName} ${year}` : `${monthName} ${year}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
});

/** Format a timestamp as a medium date and short time in the current locale. */
export function formatDateTime(value: string): string {
    return dateTimeFormatter.format(new Date(value));
}

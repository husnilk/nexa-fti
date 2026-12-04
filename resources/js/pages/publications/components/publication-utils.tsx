import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Publication } from '@/types';

export type PublicationType = Publication['type'];

/** Untranslated labels; pass them through `__()` when rendering. */
export const publicationTypeLabels: Record<PublicationType, string> = {
    journal: 'Journal',
    conference: 'Conference',
    unknown: 'Unknown',
};

const styles: Record<PublicationType, { badge: string; dot: string }> = {
    journal: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    conference: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    unknown: {
        badge: 'border-border bg-muted text-muted-foreground',
        dot: 'bg-muted-foreground/60',
    },
};

/** Whether a publication appeared in a journal or at a conference. */
export function PublicationTypeBadge({ type }: { type: PublicationType }) {
    const style = styles[type] ?? styles.unknown;

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(publicationTypeLabels[type] ?? type)}
        </Badge>
    );
}

/** The journal or conference a publication appeared in. */
export function publicationVenue(publication: Publication): string | null {
    return (
        publication.journal_publication?.journal_name ??
        publication.conference_proceeding?.conference_name ??
        null
    );
}

/** The publication's type, worked out from its venue when the server did not set it. */
export function publicationTypeOf(publication: Publication): PublicationType {
    if (publication.type) {
        return publication.type;
    }

    if (publication.journal_publication) {
        return 'journal';
    }

    return publication.conference_proceeding ? 'conference' : 'unknown';
}

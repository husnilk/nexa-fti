import { Badge } from '@/components/ui/badge';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import type { ResearchStatus } from '@/types';

/** Research and community service projects share these stages. */
export type ProjectStatus = ResearchStatus;

/** Untranslated labels; pass them through `__()` when rendering. */
export const projectStatusLabels: Record<ProjectStatus, string> = {
    proposed: 'Proposed',
    ongoing: 'Ongoing',
    completed: 'Completed',
};

export const projectStatuses = Object.keys(
    projectStatusLabels,
) as ProjectStatus[];

const styles: Record<ProjectStatus, { badge: string; dot: string }> = {
    proposed: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    ongoing: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    completed: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
};

/** A project's stage in the outlined, dotted badge the employee pages use. */
export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
    const style = styles[status] ?? styles.proposed;

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(projectStatusLabels[status] ?? status)}
        </Badge>
    );
}

/** "1 Jan 2026 – 31 Mar 2026", or an open-ended start when there is no end. */
export function formatPeriod(start: string, end: string | null): string {
    const from = formatAttendanceDate(start);

    return end
        ? `${from} – ${formatAttendanceDate(end)}`
        : __(':date – ongoing', { date: from });
}

const rupiahFormatter = new Intl.NumberFormat(intlLocale(), {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

/** An amount in rupiah, or a dash when there is none. */
export function formatRupiah(amount: string | number | null): string {
    return amount === null || amount === ''
        ? '—'
        : rupiahFormatter.format(Number(amount));
}

import { Link } from '@inertiajs/react';
import { GraduationCap } from 'lucide-react';
import { SectionCard } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { index as communityServicesIndex } from '@/routes/community-services';
import { index as publicationsIndex } from '@/routes/publications';
import { index as researchIndex } from '@/routes/research';
import type {
    DashboardAcademic,
    DashboardStatusCounts,
} from '@/types/dashboard';
import type { RouteDefinition } from '@/wayfinder';

/**
 * Publications per year as a bar chart, and research and community service
 * counted by status.
 */
export function AcademicCard({ academic }: { academic: DashboardAcademic }) {
    const { publicationsByYear, research, communityService } = academic;

    return (
        <SectionCard
            title={__('Academic Output')}
            icon={<GraduationCap className="size-4" />}
        >
            <div className="grid gap-8 lg:grid-cols-[1fr_16rem]">
                {publicationsByYear && (
                    <PublicationsChart data={publicationsByYear} />
                )}

                {(research || communityService) && (
                    <div className="space-y-6">
                        {research && (
                            <StatusBreakdown
                                title={__('Research')}
                                counts={research}
                                href={researchIndex()}
                            />
                        )}
                        {communityService && (
                            <StatusBreakdown
                                title={__('Community Service')}
                                counts={communityService}
                                href={communityServicesIndex()}
                            />
                        )}
                    </div>
                )}
            </div>
        </SectionCard>
    );
}

/**
 * A single-series column chart: one bar per year, value labelled above each bar,
 * a hover tooltip, and a screen-reader table of the same numbers.
 */
function PublicationsChart({
    data,
}: {
    data: { year: number; count: number }[];
}) {
    const max = Math.max(1, ...data.map((point) => point.count));
    const total = data.reduce((sum, point) => sum + point.count, 0);
    const first = data[0]?.year;
    const last = data[data.length - 1]?.year;

    return (
        <figure className="min-w-0">
            <figcaption className="mb-4 flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium text-foreground">
                    {__('Publications per Year')}
                </span>
                <Link
                    href={publicationsIndex()}
                    className="text-xs text-muted-foreground tabular-nums hover:text-foreground hover:underline"
                >
                    {__(':count in :first–:last', {
                        count: total,
                        first,
                        last,
                    })}
                </Link>
            </figcaption>

            <div
                className="relative flex h-44 items-end gap-3 border-b border-border sm:gap-6"
                aria-hidden
            >
                {[0.5, 1].map((fraction) => (
                    <div
                        key={fraction}
                        className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/60"
                        style={{ bottom: `${fraction * 100}%` }}
                    />
                ))}
                {data.map((point) => (
                    <div
                        key={point.year}
                        className="group relative flex h-full flex-1 flex-col items-center justify-end"
                    >
                        <span className="mb-1 text-xs font-medium text-foreground tabular-nums">
                            {point.count}
                        </span>
                        <div
                            className="w-full max-w-12 rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-80"
                            style={{
                                height: `${(point.count / max) * 85}%`,
                                minHeight: point.count > 0 ? 2 : 0,
                            }}
                        />
                        <span className="pointer-events-none absolute -top-8 z-10 rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                            {__(':year: :count publications', {
                                year: point.year,
                                count: point.count,
                            })}
                        </span>
                    </div>
                ))}
            </div>
            <div className="mt-2 flex gap-3 sm:gap-6" aria-hidden>
                {data.map((point) => (
                    <span
                        key={point.year}
                        className="flex-1 text-center text-xs text-muted-foreground tabular-nums"
                    >
                        {point.year}
                    </span>
                ))}
            </div>

            <table className="sr-only">
                <caption>{__('Publications per Year')}</caption>
                <thead>
                    <tr>
                        <th scope="col">{__('Year')}</th>
                        <th scope="col">{__('Publications')}</th>
                    </tr>
                </thead>
                <tbody>
                    {data.map((point) => (
                        <tr key={point.year}>
                            <td>{point.year}</td>
                            <td>{point.count}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </figure>
    );
}

function StatusBreakdown({
    title,
    counts,
    href,
}: {
    title: string;
    counts: DashboardStatusCounts;
    href: RouteDefinition<'get'>;
}) {
    const rows: { key: keyof DashboardStatusCounts; label: string }[] = [
        { key: 'ongoing', label: __('Ongoing') },
        { key: 'proposed', label: __('Proposed') },
        { key: 'completed', label: __('Completed') },
    ];

    return (
        <div>
            <Link
                href={href}
                className="text-sm font-medium text-foreground hover:underline"
            >
                {title}
            </Link>
            <dl className="mt-2 grid grid-cols-3 divide-x rounded-md border">
                {rows.map((row) => (
                    <div key={row.key} className="px-3 py-2 text-center">
                        <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                            {row.label}
                        </dt>
                        <dd className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
                            {counts[row.key]}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

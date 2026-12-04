import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Briefcase, Building2, Network } from 'lucide-react';
import { useState } from 'react';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    StatusPill,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { PositionConfigurationMenu } from '@/pages/organization-positions/components/position-configuration-menu';
import { index as organizationPositionsIndex } from '@/routes/organization-positions';
import {
    index as positionsIndex,
    organizationPositions as positionsByOrganization,
    show as positionShow,
} from '@/routes/positions';
import type { Position } from '@/types/position';

type PageProps = {
    positions: Position[];
};

/** Every master position with the organizations it is assigned to. */
export default function PositionOrganizationPositions({
    positions,
}: PageProps) {
    const [search, setSearch] = useState('');

    const term = search.trim().toLowerCase();
    const visible = positions.filter(
        (position) =>
            position.name.toLowerCase().includes(term) ||
            (position.organization_positions ?? []).some((assignment) =>
                (assignment.organization?.name ?? '')
                    .toLowerCase()
                    .includes(term),
            ),
    );
    const assignedCount = positions.filter(
        (position) => (position.organization_positions_count ?? 0) > 0,
    ).length;
    const assignmentCount = positions.reduce(
        (total, position) =>
            total + (position.organization_positions_count ?? 0),
        0,
    );

    return (
        <>
            <Head title={__('Positions by Organization')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Positions by Organization')}
                    description={__(
                        'Every master position and the organizations it is assigned to.',
                    )}
                    icon={<Network />}
                    actions={<PositionConfigurationMenu current="positions" />}
                >
                    <Link
                        href={positionsIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Positions')}
                    </Link>
                </PageHeader>

                <StatGroup>
                    <Stat
                        label={__('Positions')}
                        icon={<Briefcase className="size-5" />}
                        value={positions.length}
                    />
                    <Stat
                        label={__('Assigned positions')}
                        icon={<Network className="size-5" />}
                        value={assignedCount}
                    />
                    <Stat
                        label={__('Total assignments')}
                        icon={<Building2 className="size-5" />}
                        value={assignmentCount}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__(
                                'Search position or organization...',
                            )}
                        />
                    }
                    footer={
                        visible.length > 0 &&
                        __('Showing :count of :total positions', {
                            count: visible.length,
                            total: positions.length,
                        })
                    }
                >
                    <table className="w-full min-w-[820px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="w-72 px-6 py-3">
                                    {__('Position')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Organizations')}
                                </th>
                                <th className="w-24 px-6 py-3">
                                    {__('Status')}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {visible.length === 0 ? (
                                <tr>
                                    <td colSpan={3}>
                                        <EmptyState
                                            icon={
                                                <Network className="size-6" />
                                            }
                                            title={
                                                positions.length === 0
                                                    ? __(
                                                          'No positions available yet.',
                                                      )
                                                    : __(
                                                          'No positions found matching your search.',
                                                      )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                visible.map((position) => (
                                    <tr
                                        key={position.id}
                                        onClick={() =>
                                            router.visit(
                                                positionShow.url(position.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4 align-top">
                                            <p className="font-medium text-foreground">
                                                {position.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground tabular-nums">
                                                {__(
                                                    'Grade :grade · Job value :value · CG :cg',
                                                    {
                                                        grade: position.grade,
                                                        value: position.job_value,
                                                        cg: position.cg,
                                                    },
                                                )}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            {(
                                                position.organization_positions ??
                                                []
                                            ).length === 0 ? (
                                                <span className="text-muted-foreground">
                                                    {__(
                                                        'Not assigned to any organization yet.',
                                                    )}
                                                </span>
                                            ) : (
                                                <div className="flex flex-wrap gap-1.5">
                                                    {(
                                                        position.organization_positions ??
                                                        []
                                                    ).map((assignment) => (
                                                        <Badge
                                                            key={assignment.id}
                                                            variant="outline"
                                                            className="gap-1.5 font-normal"
                                                            title={__(
                                                                'Grade :grade · Job value :value · CG :cg',
                                                                {
                                                                    grade: assignment.grade,
                                                                    value: assignment.job_value,
                                                                    cg: assignment.cg,
                                                                },
                                                            )}
                                                        >
                                                            {assignment
                                                                .organization
                                                                ?.name ?? '—'}
                                                            <span className="font-mono text-muted-foreground">
                                                                {
                                                                    assignment
                                                                        .organization
                                                                        ?.code
                                                                }
                                                            </span>
                                                        </Badge>
                                                    ))}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 align-top">
                                            <StatusPill
                                                active={Boolean(
                                                    position.is_active,
                                                )}
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>
        </>
    );
}

PositionOrganizationPositions.layout = {
    breadcrumbs: [
        {
            title: __('Organization Positions'),
            href: organizationPositionsIndex(),
        },
        { title: __('Positions'), href: positionsIndex() },
        { title: __('By Organization'), href: positionsByOrganization() },
    ],
};

import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Briefcase,
    Building2,
    Eye,
    GitBranch,
    MoreHorizontal,
    Pencil,
    Plus,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import PositionController from '@/actions/App/Http/Controllers/Acl/PositionController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    SegmentedControl,
    Stat,
    StatGroup,
    StatusPill,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDebounce } from '@/hooks/use-debounce';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { PositionConfigurationMenu } from '@/pages/organization-positions/components/position-configuration-menu';
import { index as organizationPositionsIndex } from '@/routes/organization-positions';
import {
    index as positionsIndex,
    organizationPositions as positionsByOrganization,
    show as positionShow,
} from '@/routes/positions';
import type { Auth } from '@/types';
import type { Position, PositionOption } from '@/types/position';
import { PositionFormModal } from './components/position-form-modal';
import { positionDeleteBlockedReason } from './components/position-utils';

type StatusFilter = 'all' | 'active' | 'inactive';

type PageProps = {
    auth: Auth;
    positions: Position[];
    summary: {
        total: number;
        active: number;
        top_level: number;
        assigned: number;
    };
    parentPositions: PositionOption[];
    filters: { search: string; status: string };
};

export default function PositionsIndex({
    positions,
    summary,
    parentPositions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'organization.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = (filters.status || 'all') as StatusFilter;

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Position | null>(null);
    const [deleting, setDeleting] = useState<Position | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            positionsIndex(),
            {
                search: next.search || undefined,
                status:
                    next.status && next.status !== 'all'
                        ? next.status
                        : undefined,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }

    useEffect(() => {
        if (debouncedSearch !== currentSearch) {
            applyFilters({ search: debouncedSearch });
        }
        // applyFilters reads the current props; only the search drives this.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentSearch, debouncedSearch]);

    function openForm(position: Position | null): void {
        setEditing(position);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(PositionController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered = currentSearch !== '' || status !== 'all';

    return (
        <>
            <Head title={__('Positions')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Positions')}
                    description={__(
                        'Manage structural positions, hierarchy, and scoring metrics.',
                    )}
                    icon={<Briefcase />}
                    actions={
                        <>
                            <PositionConfigurationMenu current="positions" />
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Position')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Positions')}
                        icon={<Briefcase className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Active')}
                        icon={<ShieldCheck className="size-5" />}
                        value={summary.active}
                    />
                    <Stat
                        label={__('Top Level')}
                        icon={<GitBranch className="size-5" />}
                        value={summary.top_level}
                        hint={__('Without a parent position')}
                    />
                    <Stat
                        label={__('Assigned')}
                        icon={<Building2 className="size-5" />}
                        value={summary.assigned}
                        hint={
                            <Link
                                href={positionsByOrganization()}
                                className="hover:text-foreground hover:underline"
                            >
                                {__('View by organization')}
                            </Link>
                        }
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search positions...')}
                            />
                            <SegmentedControl<StatusFilter>
                                value={status}
                                onChange={(value) =>
                                    applyFilters({ status: value })
                                }
                                options={[
                                    { value: 'all', label: __('All') },
                                    { value: 'active', label: __('Active') },
                                    {
                                        value: 'inactive',
                                        label: __('Inactive'),
                                    },
                                ]}
                            />
                        </>
                    }
                    footer={
                        positions.length > 0 &&
                        __('Showing :count of :total positions', {
                            count: positions.length,
                            total: summary.total,
                        })
                    }
                >
                    <table className="w-full min-w-[980px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Position')}</th>
                                <th className="px-6 py-3">
                                    {__('Parent Position')}
                                </th>
                                <th className="w-20 px-6 py-3 text-right">
                                    {__('Grade')}
                                </th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('Job Value')}
                                </th>
                                <th className="w-16 px-6 py-3 text-right">
                                    {__('CG')}
                                </th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('SKP Point')}
                                </th>
                                <th className="w-32 px-6 py-3 text-right">
                                    {__('Organizations')}
                                </th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {positions.length === 0 ? (
                                <tr>
                                    <td colSpan={9}>
                                        <EmptyState
                                            icon={
                                                <Briefcase className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No positions found matching your search.',
                                                      )
                                                    : __('No positions yet')
                                            }
                                            action={
                                                mayManage &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Position')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                positions.map((position) => {
                                    const blockedReason =
                                        positionDeleteBlockedReason(position);

                                    return (
                                        <tr
                                            key={position.id}
                                            onClick={() =>
                                                router.visit(
                                                    positionShow.url(
                                                        position.id,
                                                    ),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="max-w-80 px-6 py-4">
                                                <p className="truncate font-medium text-foreground">
                                                    {position.name}
                                                </p>
                                                {position.description && (
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {position.description}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {position.parent?.name ?? '—'}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {position.grade}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {position.job_value}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {position.cg}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {position.skp_point}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {position.organization_positions_count ??
                                                    0}
                                            </td>
                                            <td className="px-6 py-4">
                                                <StatusPill
                                                    active={Boolean(
                                                        position.is_active,
                                                    )}
                                                />
                                            </td>
                                            <td
                                                className="px-6 py-4"
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
                                            >
                                                <div className="flex items-center justify-end gap-1">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger
                                                            asChild
                                                        >
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                aria-label={__(
                                                                    'Actions',
                                                                )}
                                                                className="size-8 cursor-pointer text-muted-foreground"
                                                            >
                                                                <MoreHorizontal className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent
                                                            align="end"
                                                            className="w-52"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    router.visit(
                                                                        positionShow.url(
                                                                            position.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {mayManage && (
                                                                <>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            openForm(
                                                                                position,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                        {__(
                                                                            'Edit',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            setDeleting(
                                                                                position,
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            blockedReason !==
                                                                            null
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        <span className="flex flex-col">
                                                                            {__(
                                                                                'Delete',
                                                                            )}
                                                                            {blockedReason && (
                                                                                <span className="text-xs text-muted-foreground">
                                                                                    {
                                                                                        blockedReason
                                                                                    }
                                                                                </span>
                                                                            )}
                                                                        </span>
                                                                    </DropdownMenuItem>
                                                                </>
                                                            )}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <PositionFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                position={editing}
                parentPositions={parentPositions}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Position')}
                description={__(
                    'Delete the position ":name"? Its responsibilities are removed too, and sub-positions move to the top level. This cannot be undone.',
                    { name: deleting?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

PositionsIndex.layout = {
    breadcrumbs: [
        {
            title: __('Organization Positions'),
            href: organizationPositionsIndex(),
        },
        { title: __('Positions'), href: positionsIndex() },
    ],
};

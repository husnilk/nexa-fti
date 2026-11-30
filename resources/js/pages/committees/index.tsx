import { Head, router, usePage } from '@inertiajs/react';
import {
    CircleCheck,
    CircleDashed,
    Eye,
    Loader,
    Pencil,
    Plus,
    Trash2,
    UsersRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import CommitteeController from '@/actions/App/Http/Controllers/CommitteeController';
import type { Paginated } from '@/components/management-ui';
import {
    EmptyState,
    PageHeader,
    PaginationFooter,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useDebounce } from '@/hooks/use-debounce';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { formatPeriod } from '@/pages/research/components/academic-utils';
import {
    index as committeesIndex,
    show as committeesShow,
} from '@/routes/committees';
import type {
    Auth,
    Committee,
    CommitteeEmployee,
    CommitteeOrganization,
} from '@/types';
import { CommitteeFormModal } from './components/committee-form-modal';
import {
    CommitteeStatusBadge,
    committeeStatuses,
    committeeStatusLabels,
    RowMenu,
} from './components/committee-utils';
import type { RowAction } from './components/committee-utils';
import { useRecordDelete } from './components/use-record-delete';

type PageProps = {
    auth: Auth;
    committees: Paginated<Committee>;
    summary: {
        total: number;
        draft: number;
        active: number;
        completed: number;
    };
    employees: CommitteeEmployee[];
    organizations: CommitteeOrganization[];
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

export default function CommitteeIndex({
    committees,
    summary,
    employees,
    organizations,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'committee.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Committee | null>(null);
    const { confirm, dialog } = useRecordDelete();

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            committeesIndex(),
            {
                search: next.search || undefined,
                status:
                    next.status && next.status !== 'all'
                        ? next.status
                        : undefined,
                per_page: next.per_page,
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

    function openForm(committee: Committee | null): void {
        setEditing(committee);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function rowActions(committee: Committee): RowAction[] {
        const view: RowAction = {
            label: __('View'),
            icon: <Eye className="size-4" />,
            onSelect: () => router.visit(committeesShow.url(committee.id)),
        };

        if (!mayManage) {
            return [view];
        }

        return [
            view,
            {
                label: __('Edit'),
                icon: <Pencil className="size-4" />,
                onSelect: () => openForm(committee),
            },
            {
                label: __('Delete'),
                icon: <Trash2 className="size-4" />,
                destructive: true,
                onSelect: () =>
                    confirm({
                        url: CommitteeController.destroy.url(committee.id),
                        title: __('Delete Committee'),
                        description: __(
                            'Delete the committee ":name" with its members, tasks, budgets, expenses and documents? This cannot be undone.',
                            { name: committee.name },
                        ),
                    }),
            },
        ];
    }

    const isFiltered = currentSearch !== '' || status !== 'all';

    return (
        <>
            <Head title={__('Committees')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Committees')}
                    description={__(
                        'Committees and working groups, who sits on them and how their work is going.',
                    )}
                    icon={<UsersRound />}
                    actions={
                        mayManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Committee')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Committees')}
                        icon={<UsersRound className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Draft')}
                        icon={<CircleDashed className="size-5" />}
                        value={summary.draft}
                        hint={__('Not started yet')}
                    />
                    <Stat
                        label={__('Active')}
                        icon={<Loader className="size-5" />}
                        value={summary.active}
                    />
                    <Stat
                        label={__('Completed')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.completed}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search name or code...')}
                            />
                            <Select
                                value={status}
                                onValueChange={(value) =>
                                    applyFilters({ status: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-40 bg-background"
                                    aria-label={__('Status')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Statuses')}
                                    </SelectItem>
                                    {committeeStatuses.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {__(committeeStatusLabels[option])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={committees}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[960px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Committee')}</th>
                                <th className="px-6 py-3">{__('Chairman')}</th>
                                <th className="px-6 py-3">
                                    {__('Sponsoring Unit')}
                                </th>
                                <th className="px-6 py-3">{__('Term')}</th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Members')}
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
                            {committees.data.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={
                                                <UsersRound className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No committees match the filters',
                                                      )
                                                    : __('No committees found.')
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
                                                        {__('Add Committee')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                committees.data.map((committee) => (
                                    <tr
                                        key={committee.id}
                                        onClick={() =>
                                            router.visit(
                                                committeesShow.url(
                                                    committee.id,
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="max-w-96 px-6 py-4">
                                            <p className="line-clamp-2 font-medium text-foreground">
                                                {committee.name}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {committee.code}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4 text-foreground">
                                            {committee.chairman?.name ?? '—'}
                                        </td>
                                        <td className="px-6 py-4 text-muted-foreground">
                                            {committee.organization?.name ??
                                                '—'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatPeriod(
                                                committee.start_date,
                                                committee.end_date,
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {committee.committee_members_count ??
                                                0}
                                        </td>
                                        <td className="px-6 py-4">
                                            <CommitteeStatusBadge
                                                status={committee.status}
                                            />
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="flex items-center justify-end">
                                                <RowMenu
                                                    actions={rowActions(
                                                        committee,
                                                    )}
                                                />
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <CommitteeFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                committee={editing}
                employees={employees}
                organizations={organizations}
            />

            {dialog}
        </>
    );
}

CommitteeIndex.layout = {
    breadcrumbs: [{ title: __('Committees'), href: committeesIndex() }],
};

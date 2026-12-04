import { Head, router, usePage } from '@inertiajs/react';
import {
    CircleCheck,
    CircleDashed,
    Download,
    Eye,
    HeartHandshake,
    Loader,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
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
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    formatPeriod,
    ProjectStatusBadge,
    projectStatusLabels,
    projectStatuses,
} from '@/pages/research/components/academic-utils';
import {
    destroy as serviceDestroy,
    exportMethod as serviceExport,
    index as serviceIndex,
    show as serviceShow,
} from '@/routes/community-services';
import type { Auth, CommunityService } from '@/types';
import { CommunityServiceFormModal } from './components/community-service-form-modal';

type PageProps = {
    auth: Auth;
    communityServices: Paginated<CommunityService>;
    summary: {
        total: number;
        proposed: number;
        ongoing: number;
        completed: number;
    };
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

export default function CommunityServiceIndex({
    communityServices,
    summary,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'community_service.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<CommunityService | null>(null);
    const [deleting, setDeleting] = useState<CommunityService | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            serviceIndex(),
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

    function openForm(project: CommunityService | null): void {
        setEditing(project);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(serviceDestroy.url(deleting.id), {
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
            <Head title={__('Community Service')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Community Service')}
                    description={__(
                        'Community service projects run by faculty staff, where they take place and who joins them.',
                    )}
                    icon={<HeartHandshake />}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <a
                                    href={
                                        serviceExport({
                                            query: {
                                                search:
                                                    search.trim() || undefined,
                                                status:
                                                    status === 'all'
                                                        ? undefined
                                                        : status,
                                            },
                                        }).url
                                    }
                                >
                                    <Download className="size-4" />
                                    {__('Download Excel')}
                                </a>
                            </Button>
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Community Service')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Projects')}
                        icon={<HeartHandshake className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Proposed')}
                        icon={<CircleDashed className="size-5" />}
                        value={summary.proposed}
                        hint={__('Not started yet')}
                    />
                    <Stat
                        label={__('Ongoing')}
                        icon={<Loader className="size-5" />}
                        value={summary.ongoing}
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
                                placeholder={__(
                                    'Search title, location or funding...',
                                )}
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
                                    {projectStatuses.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {__(projectStatusLabels[option])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={communityServices}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[900px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Title')}</th>
                                <th className="px-6 py-3">{__('Period')}</th>
                                <th className="px-6 py-3">{__('Location')}</th>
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
                            {communityServices.data.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <HeartHandshake className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No community service matches the filters',
                                                      )
                                                    : __(
                                                          'No community service projects found.',
                                                      )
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
                                                        {__(
                                                            'Add Community Service',
                                                        )}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                communityServices.data.map((project) => {
                                    return (
                                        <tr
                                            key={project.id}
                                            onClick={() =>
                                                router.visit(
                                                    serviceShow.url(project.id),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="max-w-96 px-6 py-4">
                                                <p className="line-clamp-2 font-medium text-foreground">
                                                    {project.title}
                                                </p>
                                                {project.funding_source && (
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {project.funding_source}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                                {formatPeriod(
                                                    project.start_date,
                                                    project.end_date,
                                                )}
                                            </td>
                                            <td className="max-w-56 px-6 py-4 text-muted-foreground">
                                                <span className="line-clamp-2">
                                                    {project.location}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {project.community_service_members_count ??
                                                    0}
                                            </td>
                                            <td className="px-6 py-4">
                                                <ProjectStatusBadge
                                                    status={project.status}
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
                                                                        serviceShow.url(
                                                                            project.id,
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
                                                                                project,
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
                                                                                project,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        {__(
                                                                            'Delete',
                                                                        )}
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

            <CommunityServiceFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                project={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Community Service')}
                description={__(
                    'Delete the community service ":title" and its member list? This cannot be undone.',
                    { title: deleting?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

CommunityServiceIndex.layout = {
    breadcrumbs: [{ title: __('Community Service'), href: serviceIndex() }],
};

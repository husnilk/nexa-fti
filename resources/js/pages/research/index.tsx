import { Head, router, usePage } from '@inertiajs/react';
import {
    CircleCheck,
    CircleDashed,
    Download,
    Eye,
    Loader,
    Microscope,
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
    destroy as researchDestroy,
    exportMethod as researchExport,
    index as researchIndex,
    show as researchShow,
} from '@/routes/research';
import type { Auth, Research } from '@/types';
import {
    formatPeriod,
    formatRupiah,
    ProjectStatusBadge,
    projectStatusLabels,
    projectStatuses,
} from './components/academic-utils';
import { ResearchFormModal } from './components/research-form-modal';

type PageProps = {
    auth: Auth;
    research: Paginated<Research>;
    summary: {
        total: number;
        proposed: number;
        ongoing: number;
        completed: number;
    };
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

export default function ResearchIndex({
    research,
    summary,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'research.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Research | null>(null);
    const [deleting, setDeleting] = useState<Research | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            researchIndex(),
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

    function openForm(project: Research | null): void {
        setEditing(project);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(researchDestroy.url(deleting.id), {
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
            <Head title={__('Research')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Research')}
                    description={__(
                        'Research projects run by faculty staff, their teams and funding.',
                    )}
                    icon={<Microscope />}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <a
                                    href={
                                        researchExport({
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
                                    {__('Add Research')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Projects')}
                        icon={<Microscope className="size-5" />}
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
                                    'Search title or funding source...',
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
                            page={research}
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
                                <th className="px-6 py-3">{__('Title')}</th>
                                <th className="px-6 py-3">{__('Period')}</th>
                                <th className="px-6 py-3 text-right">
                                    {__('Budget')}
                                </th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Members')}
                                </th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('Publications')}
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
                            {research.data.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={
                                                <Microscope className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No research matches the filters',
                                                      )
                                                    : __(
                                                          'No research projects found.',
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
                                                        {__('Add Research')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                research.data.map((project) => {
                                    const hasPublications =
                                        (project.publications_count ?? 0) > 0;

                                    return (
                                        <tr
                                            key={project.id}
                                            onClick={() =>
                                                router.visit(
                                                    researchShow.url(
                                                        project.id,
                                                    ),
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
                                            <td className="px-6 py-4 text-right whitespace-nowrap text-foreground tabular-nums">
                                                {formatRupiah(project.budget)}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {project.research_members_count ??
                                                    0}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {project.publications_count ??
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
                                                                        researchShow.url(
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
                                                                        disabled={
                                                                            hasPublications
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        <span className="flex flex-col">
                                                                            {__(
                                                                                'Delete',
                                                                            )}
                                                                            {hasPublications && (
                                                                                <span className="text-xs text-muted-foreground">
                                                                                    {__(
                                                                                        'Still has publications',
                                                                                    )}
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

            <ResearchFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                research={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Research')}
                description={__(
                    'Delete the research ":title" and its member list? This cannot be undone.',
                    { title: deleting?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

ResearchIndex.layout = {
    breadcrumbs: [{ title: __('Research'), href: researchIndex() }],
};

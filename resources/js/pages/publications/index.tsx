import { Head, router, usePage } from '@inertiajs/react';
import {
    BookOpen,
    CalendarDays,
    Download,
    Eye,
    MoreHorizontal,
    Newspaper,
    Pencil,
    Plus,
    Presentation,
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
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    destroy as publicationDestroy,
    exportMethod as publicationsExport,
    index as publicationsIndex,
    show as publicationShow,
} from '@/routes/publications';
import type { Auth, Publication } from '@/types';
import type { ResearchOption } from './components/publication-form-modal';
import { PublicationFormModal } from './components/publication-form-modal';
import {
    PublicationTypeBadge,
    publicationVenue,
} from './components/publication-utils';

type PageProps = {
    auth: Auth;
    publications: Paginated<Publication>;
    summary: {
        total: number;
        journal: number;
        conference: number;
        this_year: number;
    };
    researchProjects: ResearchOption[];
    perPageOptions: number[];
    filters: { search: string; type: string; per_page: number };
};

export default function PublicationsIndex({
    publications,
    summary,
    researchProjects,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'publication.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const type = filters.type || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Publication | null>(null);
    const [deleting, setDeleting] = useState<Publication | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            publicationsIndex(),
            {
                search: next.search || undefined,
                type: next.type && next.type !== 'all' ? next.type : undefined,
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

    function openForm(publication: Publication | null): void {
        setEditing(publication);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(publicationDestroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered = currentSearch !== '' || type !== 'all';

    return (
        <>
            <Head title={__('Publications')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Publications')}
                    description={__(
                        'Journal articles and conference papers by faculty staff.',
                    )}
                    icon={<BookOpen />}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <a
                                    href={
                                        publicationsExport({
                                            query: {
                                                search:
                                                    search.trim() || undefined,
                                                type:
                                                    type === 'all'
                                                        ? undefined
                                                        : type,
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
                                    {__('Add Publication')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Publications')}
                        icon={<BookOpen className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Journal Articles')}
                        icon={<Newspaper className="size-5" />}
                        value={summary.journal}
                    />
                    <Stat
                        label={__('Conference Papers')}
                        icon={<Presentation className="size-5" />}
                        value={summary.conference}
                    />
                    <Stat
                        label={__('Published This Year')}
                        icon={<CalendarDays className="size-5" />}
                        value={summary.this_year}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search title, DOI or venue...',
                                )}
                            />
                            <Select
                                value={type}
                                onValueChange={(value) =>
                                    applyFilters({ type: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-44 bg-background"
                                    aria-label={__('Type')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Types')}
                                    </SelectItem>
                                    <SelectItem value="journal">
                                        {__('Journal')}
                                    </SelectItem>
                                    <SelectItem value="conference">
                                        {__('Conference')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={publications}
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
                                <th className="px-6 py-3">{__('Type')}</th>
                                <th className="px-6 py-3">{__('Date')}</th>
                                <th className="px-6 py-3">{__('Research')}</th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Authors')}
                                </th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {publications.data.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <BookOpen className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No publications match the filters',
                                                      )
                                                    : __(
                                                          'No publications found.',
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
                                                        {__('Add Publication')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                publications.data.map((publication) => (
                                    <tr
                                        key={publication.id}
                                        onClick={() =>
                                            router.visit(
                                                publicationShow.url(
                                                    publication.id,
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="max-w-md px-6 py-4">
                                            <p className="line-clamp-2 font-medium text-foreground">
                                                {publication.title}
                                            </p>
                                            {publicationVenue(publication) && (
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {publicationVenue(
                                                        publication,
                                                    )}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <PublicationTypeBadge
                                                type={publication.type}
                                            />
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatAttendanceDate(
                                                publication.publication_date,
                                            )}
                                        </td>
                                        <td className="max-w-56 px-6 py-4 text-muted-foreground">
                                            <span className="line-clamp-2">
                                                {publication.research?.title ??
                                                    '—'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {publication.publication_authors_count ??
                                                0}
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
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
                                                        className="w-44"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                router.visit(
                                                                    publicationShow.url(
                                                                        publication.id,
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
                                                                            publication,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <Pencil className="size-4" />
                                                                    {__('Edit')}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setDeleting(
                                                                            publication,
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
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <PublicationFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                publication={editing}
                researchProjects={researchProjects}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Publication')}
                description={__(
                    'Delete the publication ":title" and its author list? This cannot be undone.',
                    { title: deleting?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

PublicationsIndex.layout = {
    breadcrumbs: [{ title: __('Publications'), href: publicationsIndex() }],
};

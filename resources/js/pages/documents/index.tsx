import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Archive,
    CircleCheck,
    Download,
    Eye,
    FilePen,
    FileText,
    FolderCog,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import DocumentController from '@/actions/App/Http/Controllers/DocumentController';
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
import { Badge } from '@/components/ui/badge';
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
import { index as documentTypesIndex } from '@/routes/document-types';
import {
    index as documentsIndex,
    show as documentShow,
} from '@/routes/documents';
import type {
    Auth,
    DocumentFormOptions,
    DocumentStatus,
    ManagedDocument,
} from '@/types';
import { DocumentFormModal } from './components/document-form-modal';
import {
    DocumentStatusBadge,
    documentStatusLabels,
} from './components/document-utils';

type PageProps = DocumentFormOptions & {
    auth: Auth;
    documents: Paginated<ManagedDocument>;
    summary: {
        total: number;
        published: number;
        draft: number;
        archived: number;
    };
    perPageOptions: number[];
    filters: { search: string; status: string; type: string; per_page: number };
};

const statusOptions: DocumentStatus[] = ['draft', 'published', 'archived'];

export default function DocumentIndex({
    documents,
    summary,
    documentTypes,
    organizations,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = can(auth, 'document.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';
    const type = filters.type || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<ManagedDocument | null>(null);
    const [deleting, setDeleting] = useState<ManagedDocument | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            documentsIndex(),
            {
                search: next.search || undefined,
                status:
                    next.status && next.status !== 'all'
                        ? next.status
                        : undefined,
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

    function openForm(document: ManagedDocument | null): void {
        setEditing(document);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function changeStatus(
        document: ManagedDocument,
        action: 'publish' | 'archive',
    ): void {
        router.post(
            DocumentController[action].url(document.id),
            {},
            { preserveScroll: true },
        );
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(DocumentController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeleting(null),
        });
    }

    const isFiltered =
        currentSearch !== '' || status !== 'all' || type !== 'all';
    const columnCount = 6;

    return (
        <>
            <Head title={__('Documents')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Documents')}
                    description={__(
                        'Official documents, their revisions and publication status.',
                    )}
                    icon={<FileText />}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <Link href={documentTypesIndex()}>
                                    <FolderCog className="size-4" />
                                    {__('Document Types')}
                                </Link>
                            </Button>
                            {canManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Document')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Documents')}
                        icon={<FileText className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Published')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.published}
                    />
                    <Stat
                        label={__('Draft')}
                        icon={<FilePen className="size-5" />}
                        value={summary.draft}
                    />
                    <Stat
                        label={__('Archived')}
                        icon={<Archive className="size-5" />}
                        value={summary.archived}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search title, number or type...',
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
                                    aria-label={__('Document Type')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Types')}
                                    </SelectItem>
                                    {documentTypes.map((option) => (
                                        <SelectItem
                                            key={option.id}
                                            value={String(option.id)}
                                        >
                                            {option.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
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
                                    {statusOptions.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {__(documentStatusLabels[option])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={documents}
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
                                <th className="px-6 py-3">{__('Document')}</th>
                                <th className="px-6 py-3">{__('Type')}</th>
                                <th className="px-6 py-3">
                                    {__('Organization Unit')}
                                </th>
                                <th className="px-6 py-3">{__('Revision')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {documents.data.length === 0 ? (
                                <tr>
                                    <td colSpan={columnCount}>
                                        <EmptyState
                                            icon={
                                                <FileText className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No documents match the filters',
                                                      )
                                                    : __('No documents yet')
                                            }
                                            action={
                                                canManage &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Document')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                documents.data.map((document) => {
                                    const active =
                                        document.document_revisions?.[0];

                                    return (
                                        <tr
                                            key={document.id}
                                            onClick={() =>
                                                router.visit(
                                                    documentShow.url(
                                                        document.id,
                                                    ),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="max-w-96 px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                                        <FileText className="size-4" />
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="truncate font-medium text-foreground">
                                                            {document.title}
                                                        </p>
                                                        <p className="truncate font-mono text-xs text-muted-foreground">
                                                            {document.document_no ||
                                                                __(
                                                                    'No document number',
                                                                )}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-foreground">
                                                {document.document_type?.name ??
                                                    '—'}
                                            </td>
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {document.organization ? (
                                                    <>
                                                        {
                                                            document
                                                                .organization
                                                                .name
                                                        }{' '}
                                                        <span className="font-mono text-xs">
                                                            (
                                                            {
                                                                document
                                                                    .organization
                                                                    .code
                                                            }
                                                            )
                                                        </span>
                                                    </>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                {active ? (
                                                    <Badge
                                                        variant="outline"
                                                        className="font-mono"
                                                    >
                                                        v{active.revision_no}
                                                    </Badge>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">
                                                        {__('No file')}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <DocumentStatusBadge
                                                    status={
                                                        document.publish_status
                                                    }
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
                                                            className="w-48"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    router.visit(
                                                                        documentShow.url(
                                                                            document.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {active?.file_url && (
                                                                <DropdownMenuItem
                                                                    asChild
                                                                    className="cursor-pointer"
                                                                >
                                                                    <a
                                                                        href={
                                                                            active.file_url
                                                                        }
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                    >
                                                                        <Download className="size-4" />
                                                                        {__(
                                                                            'Download',
                                                                        )}
                                                                    </a>
                                                                </DropdownMenuItem>
                                                            )}
                                                            {canManage && (
                                                                <>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            openForm(
                                                                                document,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                        {__(
                                                                            'Edit',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    {document.publish_status ===
                                                                    'published' ? (
                                                                        <DropdownMenuItem
                                                                            onSelect={() =>
                                                                                changeStatus(
                                                                                    document,
                                                                                    'archive',
                                                                                )
                                                                            }
                                                                            className="cursor-pointer"
                                                                        >
                                                                            <Archive className="size-4" />
                                                                            {__(
                                                                                'Archive',
                                                                            )}
                                                                        </DropdownMenuItem>
                                                                    ) : (
                                                                        <DropdownMenuItem
                                                                            onSelect={() =>
                                                                                changeStatus(
                                                                                    document,
                                                                                    'publish',
                                                                                )
                                                                            }
                                                                            className="cursor-pointer"
                                                                        >
                                                                            <CircleCheck className="size-4" />
                                                                            {__(
                                                                                'Publish',
                                                                            )}
                                                                        </DropdownMenuItem>
                                                                    )}
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            setDeleting(
                                                                                document,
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

            <DocumentFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                document={editing}
                documentTypes={documentTypes}
                organizations={organizations}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Document')}
                description={__(
                    'Delete ":title" and all its revision files? This cannot be undone.',
                    { title: deleting?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

DocumentIndex.layout = {
    breadcrumbs: [{ title: __('Documents'), href: documentsIndex() }],
};

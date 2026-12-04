import { Head, router, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    Download,
    Eye,
    Library,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
    Users,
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
import {
    destroy as bookDestroy,
    exportMethod as booksExport,
    index as booksIndex,
    show as bookShow,
} from '@/routes/books';
import type { AcademicPerson, Auth, Book } from '@/types';
import { BookFormModal } from './components/book-form-modal';

type PageProps = {
    auth: Auth;
    books: Paginated<Book>;
    summary: {
        total: number;
        authors: number;
        this_year: number;
    };
    types: string[];
    people: AcademicPerson[];
    perPageOptions: number[];
    filters: { search: string; type: string; per_page: number };
};

export default function BooksIndex({
    books,
    summary,
    types,
    people,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'book.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const type = filters.type || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Book | null>(null);
    const [deleting, setDeleting] = useState<Book | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            booksIndex(),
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

    function openForm(book: Book | null): void {
        setEditing(book);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(bookDestroy.url(deleting.id), {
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
            <Head title={__('Authored Books')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Authored Books')}
                    description={__(
                        'Books written by faculty staff and who wrote them.',
                    )}
                    icon={<Library />}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <a
                                    href={
                                        booksExport({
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
                                    {__('Add Book')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Total Books')}
                        icon={<Library className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Authors')}
                        icon={<Users className="size-5" />}
                        value={summary.authors}
                        hint={__('People with at least one book')}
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
                                    'Search title, author, publisher or ISBN...',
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
                                    {types.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {option}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={books}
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
                                <th className="px-6 py-3">{__('Authors')}</th>
                                <th className="px-6 py-3">{__('Type')}</th>
                                <th className="px-6 py-3">{__('Publisher')}</th>
                                <th className="w-20 px-6 py-3 text-right">
                                    {__('Year')}
                                </th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {books.data.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <Library className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No books match the filters',
                                                      )
                                                    : __(
                                                          'No authored books found.',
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
                                                        {__('Add Book')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                books.data.map((book) => (
                                    <tr
                                        key={book.id}
                                        onClick={() =>
                                            router.visit(bookShow.url(book.id))
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="max-w-md px-6 py-4">
                                            <p className="line-clamp-2 font-medium text-foreground">
                                                {book.title}
                                            </p>
                                            {book.isbn && (
                                                <p className="font-mono text-xs text-muted-foreground">
                                                    {book.isbn}
                                                </p>
                                            )}
                                        </td>
                                        <td className="max-w-64 px-6 py-4 text-muted-foreground">
                                            <span className="line-clamp-2">
                                                {(book.authors ?? [])
                                                    .map(
                                                        (author) => author.name,
                                                    )
                                                    .join(', ') || '—'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <Badge variant="outline">
                                                {book.type}
                                            </Badge>
                                        </td>
                                        <td className="px-6 py-4 text-muted-foreground">
                                            {book.publisher || '—'}
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {book.publication_year ?? '—'}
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
                                                                    bookShow.url(
                                                                        book.id,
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
                                                                            book,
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
                                                                            book,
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

            <BookFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                book={editing}
                types={types}
                people={people}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Book')}
                description={__(
                    'Delete the book ":title"? This cannot be undone.',
                    { title: deleting?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

BooksIndex.layout = {
    breadcrumbs: [{ title: __('Authored Books'), href: booksIndex() }],
};

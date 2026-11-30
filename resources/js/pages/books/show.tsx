import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BookMarked,
    Building,
    CalendarDays,
    FileText,
    Hash,
    Library,
    Pencil,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import BookController from '@/actions/App/Http/Controllers/BookController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as booksIndex } from '@/routes/books';
import type { AcademicPerson, Auth, Book } from '@/types';
import { BookFormModal } from './components/book-form-modal';

type PageProps = {
    auth: Auth;
    book: Book;
    types: string[];
    people: AcademicPerson[];
};

export default function BookShow({ book, types, people }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'book.manage');
    const getInitials = useInitials();

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const authors = book.authors ?? [];
    const peopleById = new Map(people.map((person) => [person.id, person]));

    function destroyBook(): void {
        router.delete(BookController.destroy.url(book.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <>
            <Head title={__('Book Detail: :title', { title: book.title })} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={booksIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Authored Books')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Library className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {book.title}
                            </h1>
                            <Badge variant="outline">{book.type}</Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            {book.publisher && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Building className="size-3.5" />
                                    {book.publisher}
                                </span>
                            )}
                            {book.publication_year && (
                                <span className="inline-flex items-center gap-1.5 tabular-nums">
                                    <CalendarDays className="size-3.5" />
                                    {book.publication_year}
                                </span>
                            )}
                            {book.isbn && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Hash className="size-3.5" />
                                    <span className="font-mono">
                                        {book.isbn}
                                    </span>
                                </span>
                            )}
                        </div>
                    </div>
                    {mayManage && (
                        <div className="flex shrink-0 items-center gap-2">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setFormKey((key) => key + 1);
                                    setFormOpen(true);
                                }}
                                className="cursor-pointer gap-2"
                            >
                                <Pencil className="size-4" />
                                {__('Edit')}
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => setDeleteOpen(true)}
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                                {__('Delete')}
                            </Button>
                        </div>
                    )}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Publication Details')}
                            icon={<BookMarked className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3">
                                <Metric
                                    label={__('Book Type')}
                                    value={book.type}
                                />
                                <Metric
                                    label={__('Publication Year')}
                                    value={book.publication_year ?? '—'}
                                />
                                <Metric
                                    label={__('Authors')}
                                    value={authors.length}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Description')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {book.description ||
                                    __('No description provided.')}
                            </p>
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Authors (:count)', {
                                count: authors.length,
                            })}
                            icon={<Users className="size-4" />}
                            flush
                        >
                            {authors.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__(
                                        'No authors associated with this book.',
                                    )}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {authors.map((author) => (
                                        <li
                                            key={author.id}
                                            className="flex items-center gap-3 px-6 py-3"
                                        >
                                            <Avatar className="size-9">
                                                <AvatarFallback className="bg-primary/10 text-xs text-primary">
                                                    {getInitials(author.name)}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {author.name}
                                                </p>
                                                {peopleById.get(author.id)
                                                    ?.emp_number && (
                                                    <p className="font-mono text-xs text-muted-foreground">
                                                        {
                                                            peopleById.get(
                                                                author.id,
                                                            )?.emp_number
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <BookFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                book={book}
                types={types}
                people={people}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Book')}
                description={__(
                    'Delete the book ":title"? This cannot be undone.',
                    { title: book.title },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyBook}
            />
        </>
    );
}

BookShow.layout = {
    breadcrumbs: [
        { title: __('Authored Books'), href: booksIndex() },
        { title: __('Detail'), href: '' },
    ],
};

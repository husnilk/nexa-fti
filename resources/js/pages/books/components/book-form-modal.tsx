import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import BookController from '@/actions/App/Http/Controllers/BookController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { PersonMultiSelect } from '@/pages/research/components/person-combobox';
import type { AcademicPerson, Book } from '@/types';

/**
 * Add or edit an authored book and who wrote it. The type is free text with
 * the types already in use offered as suggestions. Mount with a fresh `key`
 * per open.
 */
export function BookFormModal({
    open,
    onOpenChange,
    book,
    types,
    people,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    book: Book | null;
    types: string[];
    people: AcademicPerson[];
}) {
    const { data, setData, post, put, processing, errors } = useForm({
        title: book?.title ?? '',
        type: book?.type ?? '',
        publisher: book?.publisher ?? '',
        publication_year: book?.publication_year
            ? String(book.publication_year)
            : String(new Date().getFullYear()),
        isbn: book?.isbn ?? '',
        description: book?.description ?? '',
        authors: (book?.authors ?? []).map((author) => author.id),
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (book) {
            put(BookController.update.url(book.id), options);
        } else {
            post(BookController.store.url(), options);
        }
    }

    const authorError =
        errors.authors ??
        Object.entries(errors).find(([key]) => key.startsWith('authors.'))?.[1];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {book ? __('Edit Book') : __('Add Book')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'The book, its publication details and the staff who wrote it.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="book-title">{__('Book Title')}</Label>
                        <Input
                            id="book-title"
                            value={data.title}
                            maxLength={255}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder={__('e.g. Introduction to Algorithms')}
                            required
                        />
                        <InputError message={errors.title} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="book-authors">{__('Authors')}</Label>
                        <PersonMultiSelect
                            id="book-authors"
                            people={people}
                            value={data.authors}
                            onChange={(value) => setData('authors', value)}
                        />
                        <InputError message={authorError} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="book-type">{__('Book Type')}</Label>
                            <Input
                                id="book-type"
                                list="book-type-options"
                                value={data.type}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('type', e.target.value)
                                }
                                placeholder={__('e.g. Textbook, Monograph')}
                                required
                            />
                            <datalist id="book-type-options">
                                {types.map((type) => (
                                    <option key={type} value={type} />
                                ))}
                            </datalist>
                            <InputError message={errors.type} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="book-publisher">
                                {__('Publisher')}
                            </Label>
                            <Input
                                id="book-publisher"
                                value={data.publisher}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('publisher', e.target.value)
                                }
                            />
                            <InputError message={errors.publisher} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="book-year">
                                {__('Publication Year')}
                            </Label>
                            <Input
                                id="book-year"
                                type="number"
                                min={1000}
                                max={new Date().getFullYear() + 5}
                                value={data.publication_year}
                                onChange={(e) =>
                                    setData('publication_year', e.target.value)
                                }
                            />
                            <InputError message={errors.publication_year} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="book-isbn">ISBN</Label>
                            <Input
                                id="book-isbn"
                                value={data.isbn}
                                maxLength={50}
                                onChange={(e) =>
                                    setData('isbn', e.target.value)
                                }
                                placeholder="978-3-16-148410-0"
                            />
                            <InputError message={errors.isbn} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="book-description">
                            {__('Description')}
                        </Label>
                        <Textarea
                            id="book-description"
                            rows={4}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder={__('Summary or description...')}
                        />
                        <InputError message={errors.description} />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            disabled={processing || data.authors.length === 0}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {__('Save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

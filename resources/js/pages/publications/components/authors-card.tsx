import { router, useForm } from '@inertiajs/react';
import {
    Mail,
    MoreHorizontal,
    Pencil,
    Save,
    Trash2,
    UserPlus,
    Users,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import {
    destroy as authorDestroy,
    store as authorStore,
    update as authorUpdate,
} from '@/actions/App/Http/Controllers/Academic/PublicationAuthorController';
import InputError from '@/components/input-error';
import { SectionCard } from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { __ } from '@/lib/i18n';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import type { AcademicPerson, PublicationAuthor } from '@/types';

/**
 * Add an author at a byline position, or change an author's position and
 * corresponding flag. Mount with a fresh `key` per open.
 */
function AuthorFormModal({
    open,
    onOpenChange,
    publicationId,
    author,
    nextOrder,
    people,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    publicationId: string;
    author: PublicationAuthor | null;
    nextOrder: number;
    people: AcademicPerson[];
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        publication_id: publicationId,
        user_id: author?.user_id ?? '',
        author_order: author?.author_order ?? nextOrder,
        is_corresponding: author?.is_corresponding ?? false,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (author) {
            patch(authorUpdate.url(author.id), options);
        } else {
            post(authorStore.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {author ? __('Edit Author') : __('Add Author')}
                        </DialogTitle>
                        <DialogDescription>
                            {author
                                ? __("Change :name's place in the byline.", {
                                      name: author.user?.name ?? '',
                                  })
                                : __(
                                      'Choose an author and their place in the byline.',
                                  )}
                        </DialogDescription>
                    </DialogHeader>

                    {!author && (
                        <div className="grid gap-2">
                            <Label htmlFor="author-person">
                                {__('Author')}
                            </Label>
                            <PersonCombobox
                                id="author-person"
                                people={people}
                                value={data.user_id}
                                onChange={(value) => setData('user_id', value)}
                            />
                            <InputError message={errors.user_id} />
                        </div>
                    )}

                    <div className="grid gap-2">
                        <Label htmlFor="author-order">
                            {__('Author Order')}
                        </Label>
                        <Input
                            id="author-order"
                            type="number"
                            min={1}
                            value={data.author_order}
                            onChange={(e) =>
                                setData('author_order', Number(e.target.value))
                            }
                            required
                        />
                        <InputError message={errors.author_order} />
                    </div>

                    <div className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
                        <div className="space-y-0.5">
                            <Label htmlFor="author-corresponding">
                                {__('Corresponding Author')}
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Handles correspondence with the publisher.',
                                )}
                            </p>
                        </div>
                        <Switch
                            id="author-corresponding"
                            checked={data.is_corresponding}
                            onCheckedChange={(checked) =>
                                setData('is_corresponding', checked)
                            }
                        />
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
                            disabled={processing || data.user_id === ''}
                            className="cursor-pointer gap-2"
                        >
                            {author ? (
                                <Save className="size-4" />
                            ) : (
                                <UserPlus className="size-4" />
                            )}
                            {author ? __('Save') : __('Add Author')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/** A publication's byline in order, managed through pop-ups. */
export function AuthorsCard({
    publicationId,
    authors,
    people,
    mayManage,
}: {
    publicationId: string;
    authors: PublicationAuthor[];
    people: AcademicPerson[];
    mayManage: boolean;
}) {
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<PublicationAuthor | null>(null);
    const [removing, setRemoving] = useState<PublicationAuthor | null>(null);
    const [isRemoving, setIsRemoving] = useState(false);

    const authorIds = new Set(authors.map((author) => author.user_id));
    const candidates = people.filter((person) => !authorIds.has(person.id));
    const nextOrder =
        authors.reduce(
            (highest, author) => Math.max(highest, author.author_order),
            0,
        ) + 1;

    function openForm(author: PublicationAuthor | null): void {
        setEditing(author);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmRemove(): void {
        if (!removing) {
            return;
        }

        router.delete(authorDestroy.url(removing.id), {
            preserveScroll: true,
            onStart: () => setIsRemoving(true),
            onFinish: () => {
                setIsRemoving(false);
                setRemoving(null);
            },
        });
    }

    return (
        <>
            <SectionCard
                title={__('Authors (:count)', { count: authors.length })}
                icon={<Users className="size-4" />}
                flush
                action={
                    mayManage && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openForm(null)}
                            className="cursor-pointer gap-1.5"
                        >
                            <UserPlus className="size-3.5" />
                            {__('Add')}
                        </Button>
                    )
                }
            >
                {authors.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No authors added yet.')}
                    </p>
                ) : (
                    <ol className="divide-y">
                        {authors.map((author) => (
                            <li
                                key={author.id}
                                className="flex items-center gap-3 px-6 py-3"
                            >
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-semibold text-primary">
                                    {author.author_order}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-foreground">
                                        {author.user?.name ?? __('Unknown')}
                                    </p>
                                    {author.is_corresponding && (
                                        <Badge
                                            variant="outline"
                                            className="mt-0.5 gap-1 text-[11px] font-normal text-muted-foreground"
                                        >
                                            <Mail className="size-3" />
                                            {__('Corresponding')}
                                        </Badge>
                                    )}
                                </div>
                                {mayManage && (
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                aria-label={__('Actions')}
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
                                                    openForm(author)
                                                }
                                                className="cursor-pointer"
                                            >
                                                <Pencil className="size-4" />
                                                {__('Edit')}
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                onSelect={() =>
                                                    setRemoving(author)
                                                }
                                                className="cursor-pointer text-destructive focus:text-destructive"
                                            >
                                                <Trash2 className="size-4" />
                                                {__('Remove')}
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                )}
                            </li>
                        ))}
                    </ol>
                )}
            </SectionCard>

            <AuthorFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                publicationId={publicationId}
                author={editing}
                nextOrder={nextOrder}
                people={candidates}
            />

            <ConfirmDeleteDialog
                open={removing !== null}
                title={__('Remove Author')}
                description={__('Remove :name from the authors?', {
                    name: removing?.user?.name ?? '',
                })}
                processing={isRemoving}
                onCancel={() => setRemoving(null)}
                onConfirm={confirmRemove}
            />
        </>
    );
}

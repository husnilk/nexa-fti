import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import OrganizationTypeController from '@/actions/App/Http/Controllers/Acl/OrganizationTypeController';
import InputError from '@/components/input-error';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    TableCard,
    tableHeadRowClass,
} from '@/components/management-ui';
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
import { useDebounce } from '@/hooks/use-debounce';
import { __, intlLocale } from '@/lib/i18n';
import { index as organizationTypesIndex } from '@/routes/organization-types';
import { structure as organizationsStructure } from '@/routes/organizations';
import type { Auth } from '@/types';

type OrganizationType = {
    id: string;
    name: string;
    level: number;
    created_at: string;
};

type OrganizationTypeForm = {
    name: string;
    level: string;
};

type PageProps = {
    auth: Auth;
    organizationTypes: OrganizationType[];
    filters: {
        search?: string;
    };
};

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
});

export default function OrganizationTypesIndex({
    organizationTypes,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const [isCreating, setIsCreating] = useState(false);
    const [editingType, setEditingType] = useState<OrganizationType | null>(
        null,
    );
    const [deletingType, setDeletingType] = useState<OrganizationType | null>(
        null,
    );
    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 500);
    const currentSearchFilter = filters.search || '';
    const canManage = auth.permissions.includes('organization.manage');

    useEffect(() => {
        if (debouncedSearch !== currentSearchFilter) {
            router.get(
                organizationTypesIndex(),
                { search: debouncedSearch },
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }
    }, [currentSearchFilter, debouncedSearch]);

    const createForm = useForm<OrganizationTypeForm>({
        name: '',
        level: '1',
    });

    const editForm = useForm<OrganizationTypeForm>({
        name: '',
        level: '1',
    });

    function submitCreate(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        createForm.transform((data) => ({
            ...data,
            level: Number(data.level),
        }));
        createForm.post(OrganizationTypeController.store.url(), {
            preserveScroll: true,
            onSuccess: () => {
                setIsCreating(false);
                createForm.reset();
                createForm.setData('level', '1');
            },
        });
    }

    function openEditDialog(organizationType: OrganizationType): void {
        setEditingType(organizationType);
        editForm.setData({
            name: organizationType.name,
            level: organizationType.level.toString(),
        });
        editForm.clearErrors();
    }

    function submitEdit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        if (!editingType) {
            return;
        }

        editForm.transform((data) => ({
            ...data,
            level: Number(data.level),
        }));
        editForm.patch(OrganizationTypeController.update.url(editingType.id), {
            preserveScroll: true,
            onSuccess: () => setEditingType(null),
        });
    }

    function destroyType(): void {
        if (!deletingType) {
            return;
        }

        router.delete(OrganizationTypeController.destroy.url(deletingType.id), {
            preserveScroll: true,
            onSuccess: () => setDeletingType(null),
        });
    }

    return (
        <>
            <Head title={__('Organization Types')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Organization Types')}
                    description={__(
                        'Manage organization type names and hierarchy levels.',
                    )}
                    actions={
                        canManage && (
                            <Button
                                type="button"
                                onClick={() => setIsCreating(true)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Type')}
                            </Button>
                        )
                    }
                >
                    <Link
                        href={organizationsStructure()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Organizations')}
                    </Link>
                </PageHeader>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__('Search organization types...')}
                        />
                    }
                    footer={
                        organizationTypes.length > 0 &&
                        __(':count records', {
                            count: organizationTypes.length,
                        })
                    }
                >
                    <table className="w-full min-w-[720px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Name')}</th>
                                <th className="px-6 py-3">{__('Level')}</th>
                                <th className="px-6 py-3">{__('Created')}</th>
                                <th className="px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {organizationTypes.length === 0 ? (
                                <tr>
                                    <td colSpan={4}>
                                        <EmptyState
                                            icon={<Layers className="size-6" />}
                                            title={__(
                                                'No organization types found.',
                                            )}
                                        />
                                    </td>
                                </tr>
                            ) : (
                                organizationTypes.map((organizationType) => (
                                    <tr
                                        key={organizationType.id}
                                        className="group transition-colors hover:bg-muted/50"
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
                                                    <Layers className="size-4" />
                                                </span>
                                                <span className="font-medium text-foreground">
                                                    {organizationType.name}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center rounded-sm border bg-muted px-2 py-0.5 text-xs font-medium text-foreground tabular-nums">
                                                {__('Level :level', {
                                                    level: organizationType.level,
                                                })}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {dateFormatter.format(
                                                new Date(
                                                    organizationType.created_at,
                                                ),
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            {canManage && (
                                                <div className="flex items-center justify-end gap-0.5">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        aria-label={__('Edit')}
                                                        onClick={() =>
                                                            openEditDialog(
                                                                organizationType,
                                                            )
                                                        }
                                                        className="size-8 cursor-pointer text-muted-foreground hover:text-primary"
                                                    >
                                                        <Pencil className="size-4" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        aria-label={__(
                                                            'Delete',
                                                        )}
                                                        onClick={() =>
                                                            setDeletingType(
                                                                organizationType,
                                                            )
                                                        }
                                                        className="size-8 cursor-pointer text-muted-foreground hover:text-destructive"
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <Dialog open={isCreating} onOpenChange={setIsCreating}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {__('Create Organization Type')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Add a new organization type and assign its hierarchy level.',
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitCreate} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="create-name">{__('Name')}</Label>
                            <Input
                                id="create-name"
                                value={createForm.data.name}
                                onChange={(event) =>
                                    createForm.setData(
                                        'name',
                                        event.target.value,
                                    )
                                }
                            />
                            <InputError message={createForm.errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="create-level">{__('Level')}</Label>
                            <Input
                                id="create-level"
                                type="number"
                                min={0}
                                value={createForm.data.level}
                                onChange={(event) =>
                                    createForm.setData(
                                        'level',
                                        event.target.value,
                                    )
                                }
                            />
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Level 0 is the university, level 1 its units (faculties, directorates), and higher levels the units below them.',
                                )}
                            </p>
                            <InputError message={createForm.errors.level} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsCreating(false)}
                            >
                                {__('Cancel')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={createForm.processing}
                            >
                                {__('Save')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={editingType !== null}
                onOpenChange={(open) => !open && setEditingType(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {__('Edit Organization Type')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Update the organization type name and hierarchy level.',
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEdit} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="edit-name">{__('Name')}</Label>
                            <Input
                                id="edit-name"
                                value={editForm.data.name}
                                onChange={(event) =>
                                    editForm.setData('name', event.target.value)
                                }
                            />
                            <InputError message={editForm.errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="edit-level">{__('Level')}</Label>
                            <Input
                                id="edit-level"
                                type="number"
                                min={0}
                                value={editForm.data.level}
                                onChange={(event) =>
                                    editForm.setData(
                                        'level',
                                        event.target.value,
                                    )
                                }
                            />
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Level 0 is the university, level 1 its units (faculties, directorates), and higher levels the units below them.',
                                )}
                            </p>
                            <InputError message={editForm.errors.level} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingType(null)}
                            >
                                {__('Cancel')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={editForm.processing}
                            >
                                {__('Save')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={deletingType !== null}
                onOpenChange={(open) => !open && setDeletingType(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {__('Delete Organization Type')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Are you sure you want to delete :name? This action cannot be undone.',
                                { name: deletingType?.name ?? '' },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeletingType(null)}
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={destroyType}
                        >
                            {__('Delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

OrganizationTypesIndex.layout = {
    breadcrumbs: [
        {
            title: __('Organizations'),
            href: organizationsStructure(),
        },
        {
            title: __('Organization Types'),
            href: organizationTypesIndex(),
        },
    ],
};

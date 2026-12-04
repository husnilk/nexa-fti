import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ChevronRight,
    FolderTree,
    Key,
    MoreHorizontal,
    Pencil,
    Plus,
    ShieldCheck,
    Tag,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import PermissionController from '@/actions/App/Http/Controllers/Acl/PermissionController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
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
import { __, intlLocale } from '@/lib/i18n';
import { PermissionFormModal } from '@/pages/permissions/components/permission-form-modal';
import {
    index as permissionsIndex,
    show as permissionShow,
} from '@/routes/permissions';
import { index as rolesIndex } from '@/routes/roles';
import { index as usersIndex } from '@/routes/users';
import type { Auth, Permission } from '@/types';

type PageProps = {
    auth: Auth;
    permissions: Permission[];
};

const ALL_CATEGORIES = 'all';
const UNCATEGORIZED = 'uncategorized';

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
});

function can(auth: Auth, ability: string): boolean {
    return auth.permissions.includes(ability);
}

export default function PermissionsIndex({ permissions }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'account.manage');
    const canViewRoles =
        can(auth, 'account.view') || can(auth, 'account.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Permission | null>(null);
    const [deleting, setDeleting] = useState<Permission | null>(null);
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES);

    const categories = [
        ...new Set(
            permissions
                .map((permission) => permission.category)
                .filter((category): category is string => Boolean(category)),
        ),
    ].sort((a, b) => a.localeCompare(b));
    const uncategorizedCount = permissions.filter(
        (permission) => !permission.category,
    ).length;
    const guardCount = new Set(permissions.map((p) => p.guard_name)).size;

    const term = search.trim().toLowerCase();
    const visiblePermissions = permissions.filter((permission) => {
        const matchesSearch =
            term === '' ||
            [
                permission.name,
                permission.guard_name,
                permission.category ?? '',
                permission.description ?? '',
            ]
                .join(' ')
                .toLowerCase()
                .includes(term);
        const matchesCategory =
            categoryFilter === ALL_CATEGORIES ||
            (categoryFilter === UNCATEGORIZED
                ? !permission.category
                : permission.category === categoryFilter);

        return matchesSearch && matchesCategory;
    });

    function openForm(permission: Permission | null): void {
        setEditing(permission);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyPermission(): void {
        if (!deleting) {
            return;
        }

        router.delete(PermissionController.destroy.url(deleting.uuid), {
            preserveScroll: true,
            onSuccess: () => {
                setDeleting(null);
                toast.success(__('Permission deleted successfully.'));
            },
        });
    }

    return (
        <>
            <Head title={__('Permissions')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Permissions')}
                    description={__(
                        'Manage application abilities and resource access controls.',
                    )}
                    actions={
                        <>
                            {canViewRoles && (
                                <Button asChild variant="outline">
                                    <Link href={rolesIndex()} className="gap-2">
                                        <ShieldCheck className="size-4" />
                                        {__('Roles')}
                                    </Link>
                                </Button>
                            )}
                            {mayManage && (
                                <Button
                                    type="button"
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Permission')}
                                </Button>
                            )}
                        </>
                    }
                >
                    <Link
                        href={usersIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Users')}
                    </Link>
                </PageHeader>

                <StatGroup>
                    <Stat
                        label={__('Total permissions')}
                        icon={<Key className="size-5" />}
                        value={permissions.length}
                        hint={__(':count guards', { count: guardCount })}
                    />
                    <Stat
                        label={__('Categories')}
                        icon={<FolderTree className="size-5" />}
                        value={categories.length}
                        hint={__('Groups of related permissions')}
                    />
                    <Stat
                        label={__('Uncategorized')}
                        icon={<Tag className="size-5" />}
                        value={uncategorizedCount}
                        hint={__('Permissions without a category')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search permissions...')}
                            />
                            <Select
                                value={categoryFilter}
                                onValueChange={setCategoryFilter}
                            >
                                <SelectTrigger
                                    aria-label={__('Category')}
                                    className="w-full bg-background md:w-56"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_CATEGORIES}>
                                        {__('All categories')}
                                    </SelectItem>
                                    {categories.map((category) => (
                                        <SelectItem
                                            key={category}
                                            value={category}
                                            className="capitalize"
                                        >
                                            {category}
                                        </SelectItem>
                                    ))}
                                    {uncategorizedCount > 0 && (
                                        <SelectItem value={UNCATEGORIZED}>
                                            {__('Uncategorized')}
                                        </SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        visiblePermissions.length > 0 &&
                        __('Showing :count of :total permissions', {
                            count: visiblePermissions.length,
                            total: permissions.length,
                        })
                    }
                >
                    <table className="w-full min-w-[820px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">
                                    {__('Permission')}
                                </th>
                                <th className="px-6 py-3">{__('Category')}</th>
                                <th className="px-6 py-3">{__('Guard')}</th>
                                <th className="px-4 py-3 text-right">
                                    {__('Roles')}
                                </th>
                                <th className="px-6 py-3">{__('Created')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {visiblePermissions.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={<Key className="size-6" />}
                                            title={
                                                permissions.length === 0
                                                    ? __(
                                                          'No permissions found.',
                                                      )
                                                    : __(
                                                          'No permissions match the filters',
                                                      )
                                            }
                                            description={
                                                permissions.length === 0
                                                    ? undefined
                                                    : __(
                                                          'Try another search or category.',
                                                      )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                visiblePermissions.map((permission) => (
                                    <tr
                                        key={permission.uuid}
                                        onClick={() =>
                                            router.visit(
                                                permissionShow.url(
                                                    permission.uuid,
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
                                                    <Key className="size-4" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="truncate font-mono text-sm font-medium text-foreground">
                                                        {permission.name}
                                                    </p>
                                                    {permission.description && (
                                                        <p className="line-clamp-1 max-w-md text-xs text-muted-foreground">
                                                            {
                                                                permission.description
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {permission.category ? (
                                                <span className="rounded-sm border bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground capitalize">
                                                    {permission.category}
                                                </span>
                                            ) : (
                                                <span className="text-xs text-muted-foreground italic">
                                                    {__('Uncategorized')}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <code className="rounded-sm border bg-background px-1.5 py-0.5 text-xs text-muted-foreground">
                                                {permission.guard_name}
                                            </code>
                                        </td>
                                        <td className="px-4 py-4 text-right font-semibold text-foreground tabular-nums">
                                            {permission.roles_count ?? 0}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {dateFormatter.format(
                                                new Date(permission.created_at),
                                            )}
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="flex items-center justify-end gap-1">
                                                {mayManage && (
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger
                                                            asChild
                                                        >
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                aria-label={__(
                                                                    'Actions for :name',
                                                                    {
                                                                        name: permission.name,
                                                                    },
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
                                                                    openForm(
                                                                        permission,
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
                                                                        permission,
                                                                    )
                                                                }
                                                                className="cursor-pointer text-destructive focus:text-destructive"
                                                            >
                                                                <Trash2 className="size-4" />
                                                                {__('Delete')}
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                )}
                                                <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            {mayManage && (
                <PermissionFormModal
                    key={formKey}
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    permission={editing}
                    categories={categories}
                />
            )}

            <Dialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Delete Permission')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'This removes :name from every assigned role and user.',
                                { name: deleting?.name ?? '' },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeleting(null)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={destroyPermission}
                            className="cursor-pointer"
                        >
                            {__('Delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

PermissionsIndex.layout = {
    breadcrumbs: [
        { title: __('System'), href: '#' },
        { title: __('Users'), href: usersIndex() },
        { title: __('Permissions'), href: permissionsIndex() },
    ],
};

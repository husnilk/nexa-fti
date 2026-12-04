import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ChevronRight,
    Key,
    Lock,
    MoreHorizontal,
    Pencil,
    Plus,
    Shield,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import RoleController from '@/actions/App/Http/Controllers/Acl/RoleController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    SegmentedControl,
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
import { __, intlLocale } from '@/lib/i18n';
import { index as permissionsIndex } from '@/routes/permissions';
import { index as rolesIndex, show as roleShow } from '@/routes/roles';
import { index as usersIndex } from '@/routes/users';
import type { Auth, Permission } from '@/types';
import type { Role } from '@/types/role';

type PageProps = {
    auth: Auth;
    roles: Role[];
    permissions: Permission[];
};

type KindFilter = 'all' | 'built-in' | 'custom';

const VISIBLE_PERMISSIONS = 3;

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
});

function can(auth: Auth, ability: string): boolean {
    return auth.permissions.includes(ability);
}

export default function RolesIndex({ roles, permissions }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'account.manage');
    const canViewPermissions =
        can(auth, 'account.view') || can(auth, 'account.manage');

    const [deleting, setDeleting] = useState<Role | null>(null);
    const [search, setSearch] = useState('');
    const [kindFilter, setKindFilter] = useState<KindFilter>('all');

    const builtInCount = roles.filter((role) => role.is_protected).length;
    const term = search.trim().toLowerCase();
    const visibleRoles = roles.filter((role) => {
        const matchesSearch =
            term === '' ||
            role.name.toLowerCase().includes(term) ||
            role.permissions.some((permission) =>
                permission.name.toLowerCase().includes(term),
            );
        const matchesKind =
            kindFilter === 'all' ||
            (kindFilter === 'built-in') === role.is_protected;

        return matchesSearch && matchesKind;
    });

    const kindTabs: { value: KindFilter; label: string; count: number }[] = [
        { value: 'all', label: __('All'), count: roles.length },
        { value: 'built-in', label: __('Built-in'), count: builtInCount },
        {
            value: 'custom',
            label: __('Custom'),
            count: roles.length - builtInCount,
        },
    ];

    function destroyRole(): void {
        if (!deleting) {
            return;
        }

        router.delete(RoleController.destroy.url(deleting.uuid), {
            preserveScroll: true,
            onSuccess: () => {
                setDeleting(null);
                toast.success(__('Role deleted successfully.'));
            },
            onError: (errors) => {
                setDeleting(null);
                toast.error(Object.values(errors)[0]);
            },
        });
    }

    return (
        <>
            <Head title={__('Roles')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Roles')}
                    description={__(
                        'Manage user roles and their assigned permissions.',
                    )}
                    actions={
                        <>
                            {canViewPermissions && (
                                <Button asChild variant="outline">
                                    <Link
                                        href={permissionsIndex()}
                                        className="gap-2"
                                    >
                                        <Key className="size-4" />
                                        {__('Permissions')}
                                    </Link>
                                </Button>
                            )}
                            {mayManage && (
                                <Button asChild>
                                    <Link
                                        href={RoleController.create.url()}
                                        className="gap-2"
                                    >
                                        <Plus className="size-4" />
                                        {__('Add Role')}
                                    </Link>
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
                        label={__('Total roles')}
                        icon={<Shield className="size-5" />}
                        value={roles.length}
                        hint={__(':count built-in', { count: builtInCount })}
                    />
                    <Stat
                        label={__('Total permissions')}
                        icon={<Key className="size-5" />}
                        value={permissions.length}
                        hint={__('Available to assign')}
                    />
                    <Stat
                        label={__('Roles with permissions')}
                        icon={<ShieldCheck className="size-5" />}
                        value={
                            roles.filter((role) => role.permissions.length > 0)
                                .length
                        }
                        hint={__(':count without permissions', {
                            count: roles.filter(
                                (role) => role.permissions.length === 0,
                            ).length,
                        })}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search roles...')}
                            />
                            <SegmentedControl
                                value={kindFilter}
                                onChange={setKindFilter}
                                options={kindTabs}
                            />
                        </>
                    }
                    footer={
                        visibleRoles.length > 0 &&
                        __('Showing :count of :total roles', {
                            count: visibleRoles.length,
                            total: roles.length,
                        })
                    }
                >
                    <table className="w-full min-w-[820px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Role')}</th>
                                <th className="px-6 py-3">
                                    {__('Permissions')}
                                </th>
                                <th className="px-4 py-3 text-right">
                                    {__('Users')}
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
                            {visibleRoles.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <EmptyState
                                            icon={<Shield className="size-6" />}
                                            title={__('No roles found.')}
                                            description={__(
                                                'Try another search or filter.',
                                            )}
                                        />
                                    </td>
                                </tr>
                            ) : (
                                visibleRoles.map((role) => (
                                    <tr
                                        key={role.uuid}
                                        onClick={() =>
                                            router.visit(
                                                roleShow.url(role.uuid),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className={`flex size-9 shrink-0 items-center justify-center rounded-md border ${
                                                        role.is_protected
                                                            ? 'border-primary bg-primary text-primary-foreground'
                                                            : 'border-primary/20 bg-primary/10 text-primary'
                                                    }`}
                                                >
                                                    <Shield className="size-4" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {role.name}
                                                    </p>
                                                    {role.is_protected && (
                                                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                                            <Lock className="size-3" />
                                                            {__('Built-in')}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {role.permissions.length === 0 ? (
                                                <span className="text-xs text-muted-foreground italic">
                                                    {__('No permissions')}
                                                </span>
                                            ) : (
                                                <div className="flex max-w-lg flex-wrap gap-1.5">
                                                    {role.permissions
                                                        .slice(
                                                            0,
                                                            VISIBLE_PERMISSIONS,
                                                        )
                                                        .map((permission) => (
                                                            <code
                                                                key={
                                                                    permission.uuid
                                                                }
                                                                className="rounded-sm border bg-muted px-1.5 py-0.5 text-xs text-foreground"
                                                            >
                                                                {
                                                                    permission.name
                                                                }
                                                            </code>
                                                        ))}
                                                    {role.permissions.length >
                                                        VISIBLE_PERMISSIONS && (
                                                        <span className="rounded-sm border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                                                            {__(
                                                                '+:count more',
                                                                {
                                                                    count:
                                                                        role
                                                                            .permissions
                                                                            .length -
                                                                        VISIBLE_PERMISSIONS,
                                                                },
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-4 text-right font-semibold text-foreground tabular-nums">
                                            {role.users_count ?? 0}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {dateFormatter.format(
                                                new Date(role.created_at),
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
                                                                        name: role.name,
                                                                    },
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
                                                                asChild
                                                                className="cursor-pointer"
                                                            >
                                                                <Link
                                                                    href={RoleController.edit.url(
                                                                        role.uuid,
                                                                    )}
                                                                >
                                                                    <Pencil className="size-4" />
                                                                    {__('Edit')}
                                                                </Link>
                                                            </DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            {role.is_protected ? (
                                                                <DropdownMenuItem
                                                                    disabled
                                                                >
                                                                    <Lock className="size-4" />
                                                                    {__(
                                                                        'Built-in, cannot delete',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            ) : (
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setDeleting(
                                                                            role,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer text-destructive focus:text-destructive"
                                                                >
                                                                    <Trash2 className="size-4" />
                                                                    {__(
                                                                        'Delete',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            )}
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

            <Dialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Delete Role')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'This removes :name from every assigned user.',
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
                            onClick={destroyRole}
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

RolesIndex.layout = {
    breadcrumbs: [
        { title: __('System'), href: '#' },
        { title: __('Users'), href: usersIndex() },
        { title: __('Roles'), href: rolesIndex() },
    ],
};

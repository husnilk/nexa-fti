import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ChevronRight,
    Key,
    Lock,
    MoreHorizontal,
    Pencil,
    Shield,
    Trash2,
    Users as UsersIcon,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import RoleController from '@/actions/App/Http/Controllers/Acl/RoleController';
import {
    EmptyState,
    Metric,
    SearchInput,
    SectionCard,
    StatusPill,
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { __, intlLocale } from '@/lib/i18n';
import { initials } from '@/pages/users/components/user-utils';
import { show as permissionShow } from '@/routes/permissions';
import { index as rolesIndex } from '@/routes/roles';
import { index as usersIndex, show as userShow } from '@/routes/users';
import type { Auth, Permission } from '@/types';
import type { Role } from '@/types/role';

type RoleUser = {
    id: string;
    name: string;
    email: string;
    is_active: boolean;
};

type PageProps = {
    auth: Auth;
    role: Role;
    users: RoleUser[];
};

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
});

function can(auth: Auth, ability: string): boolean {
    return auth.permissions.includes(ability);
}

export default function RoleShow({ role, users }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'account.manage');

    const [search, setSearch] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);

    const term = search.trim().toLowerCase();
    const visibleUsers = users.filter(
        (user) =>
            term === '' ||
            `${user.name} ${user.email}`.toLowerCase().includes(term),
    );
    const activeCount = users.filter((user) => user.is_active).length;

    const permissionGroups = role.permissions.reduce<
        Record<string, Permission[]>
    >((groups, permission) => {
        const category = permission.category || __('Uncategorized');
        (groups[category] ??= []).push(permission);

        return groups;
    }, {});

    function destroyRole(): void {
        router.delete(RoleController.destroy.url(role.uuid), {
            onSuccess: () => toast.success(__('Role deleted successfully.')),
            onError: (errors) => {
                setIsDeleting(false);
                toast.error(Object.values(errors)[0]);
            },
        });
    }

    return (
        <>
            <Head title={__('Role: :name', { name: role.name })} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <Link
                    href={rolesIndex()}
                    className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" /> {__('Back to Roles')}
                </Link>

                {/* Hero */}
                <section className="overflow-hidden rounded-lg border border-t-4 border-t-primary bg-card shadow-xs">
                    <div className="flex flex-col gap-6 p-6 lg:flex-row lg:items-start lg:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                                <Shield className="size-6" />
                            </span>
                            <div className="min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                                        {role.name}
                                    </h1>
                                    {role.is_protected && (
                                        <span className="inline-flex items-center gap-1 rounded-sm border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                                            <Lock className="size-3" />
                                            {__('Built-in')}
                                        </span>
                                    )}
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    {__(
                                        'Users holding this role and the permissions it grants.',
                                    )}
                                </p>
                            </div>
                        </div>

                        {mayManage && (
                            <div className="flex shrink-0 items-center gap-2">
                                <Button asChild>
                                    <Link
                                        href={RoleController.edit.url(
                                            role.uuid,
                                        )}
                                        className="gap-2"
                                    >
                                        <Pencil className="size-4" />
                                        {__('Edit')}
                                    </Link>
                                </Button>
                                {!role.is_protected && (
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                aria-label={__('More actions')}
                                                className="cursor-pointer"
                                            >
                                                <MoreHorizontal className="size-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem
                                                onSelect={() =>
                                                    setIsDeleting(true)
                                                }
                                                className="cursor-pointer text-destructive focus:text-destructive"
                                            >
                                                <Trash2 className="size-4" />
                                                {__('Delete Role')}
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-px border-t bg-border lg:grid-cols-4">
                        <Metric label={__('Users')} value={users.length} />
                        <Metric
                            label={__('Active Users')}
                            value={activeCount}
                        />
                        <Metric
                            label={__('Permissions')}
                            value={role.permissions.length}
                        />
                        <Metric
                            label={__('Created')}
                            value={
                                <span className="text-base">
                                    {dateFormatter.format(
                                        new Date(role.created_at),
                                    )}
                                </span>
                            }
                        />
                    </div>
                </section>

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Users */}
                    <div className="lg:col-span-8">
                        <section className="overflow-hidden rounded-lg border bg-card shadow-xs">
                            <header className="flex flex-col gap-3 border-b bg-muted/40 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
                                <h2 className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                                    <UsersIcon className="size-4 text-primary" />
                                    {__('Users with this Role')}
                                </h2>
                                {users.length > 0 && (
                                    <SearchInput
                                        value={search}
                                        onChange={setSearch}
                                        placeholder={__('Search users...')}
                                    />
                                )}
                            </header>

                            {visibleUsers.length === 0 ? (
                                <EmptyState
                                    icon={<UsersIcon className="size-6" />}
                                    title={
                                        users.length === 0
                                            ? __('No users hold this role yet.')
                                            : __(
                                                  'No users found matching your search.',
                                              )
                                    }
                                    description={
                                        users.length === 0
                                            ? __(
                                                  'Assign the role to a user from User Management.',
                                              )
                                            : undefined
                                    }
                                    action={
                                        users.length === 0 && (
                                            <Button asChild variant="outline">
                                                <Link href={usersIndex()}>
                                                    {__('Open Users')}
                                                </Link>
                                            </Button>
                                        )
                                    }
                                />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[560px] border-collapse text-left">
                                        <thead>
                                            <tr className={tableHeadRowClass}>
                                                <th className="px-6 py-3">
                                                    {__('User')}
                                                </th>
                                                <th className="px-6 py-3">
                                                    {__('Status')}
                                                </th>
                                                <th className="w-12 px-6 py-3">
                                                    <span className="sr-only">
                                                        {__('Open')}
                                                    </span>
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y text-sm">
                                            {visibleUsers.map((user) => (
                                                <tr
                                                    key={user.id}
                                                    onClick={() =>
                                                        router.visit(
                                                            userShow.url(
                                                                user.id,
                                                            ),
                                                        )
                                                    }
                                                    className="group cursor-pointer transition-colors hover:bg-muted/50"
                                                >
                                                    <td className="px-6 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <span
                                                                className={`flex size-8 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${
                                                                    user.is_active
                                                                        ? 'border-primary/20 bg-primary/10 text-primary'
                                                                        : 'bg-muted text-muted-foreground'
                                                                }`}
                                                            >
                                                                {initials(
                                                                    user.name,
                                                                )}
                                                            </span>
                                                            <div className="min-w-0">
                                                                <p className="truncate font-medium text-foreground">
                                                                    {user.name}
                                                                </p>
                                                                <p className="truncate text-xs text-muted-foreground">
                                                                    {user.email}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-3.5">
                                                        <StatusPill
                                                            active={
                                                                user.is_active
                                                            }
                                                        />
                                                    </td>
                                                    <td className="px-6 py-3.5">
                                                        <ChevronRight className="ml-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {visibleUsers.length > 0 && (
                                <div className="border-t bg-muted/40 px-6 py-3 text-xs text-muted-foreground">
                                    {__('Showing :count of :total users', {
                                        count: visibleUsers.length,
                                        total: users.length,
                                    })}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Permissions */}
                    <div className="lg:col-span-4">
                        <SectionCard
                            title={__('Permissions')}
                            icon={<Key className="size-4" />}
                            flush
                        >
                            {role.permissions.length === 0 ? (
                                <p className="px-6 py-6 text-sm text-muted-foreground">
                                    {__('No permissions')}
                                </p>
                            ) : (
                                <div className="divide-y">
                                    {Object.entries(permissionGroups).map(
                                        ([category, items]) => (
                                            <div key={category}>
                                                <p className="bg-muted/40 px-6 py-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                                    {category}
                                                    <span className="ml-1.5 tabular-nums">
                                                        ({items.length})
                                                    </span>
                                                </p>
                                                <ul>
                                                    {items.map((permission) => (
                                                        <li
                                                            key={
                                                                permission.uuid
                                                            }
                                                        >
                                                            <Link
                                                                href={permissionShow.url(
                                                                    permission.uuid,
                                                                )}
                                                                className="group flex items-center justify-between gap-2 px-6 py-2 transition-colors hover:bg-muted/50"
                                                            >
                                                                <code className="truncate text-xs text-foreground">
                                                                    {
                                                                        permission.name
                                                                    }
                                                                </code>
                                                                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                                                            </Link>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        ),
                                    )}
                                </div>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <Dialog open={isDeleting} onOpenChange={setIsDeleting}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Delete Role')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'This removes :name from every assigned user.',
                                { name: role.name },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsDeleting(false)}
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

RoleShow.layout = {
    breadcrumbs: [
        { title: __('System'), href: '#' },
        { title: __('Roles'), href: rolesIndex() },
        { title: __('Detail'), href: '' },
    ],
};

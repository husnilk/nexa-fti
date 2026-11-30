import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ChevronDown,
    ChevronRight,
    KeyRound,
    MoreHorizontal,
    Pencil,
    Plus,
    ShieldCheck,
    Trash2,
    UserCheck,
    UserMinus,
    Users as UsersIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import UserController from '@/actions/App/Http/Controllers/Acl/UserController';
import {
    EmptyState,
    PageHeader,
    PaginationFooter,
    SearchInput,
    SegmentedControl,
    Stat,
    StatGroup,
    StatusPill,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import type { Paginated } from '@/components/management-ui';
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
import { useDebounce } from '@/hooks/use-debounce';
import { __, intlLocale } from '@/lib/i18n';
import { UserFormModal } from '@/pages/users/components/user-form-modal';
import type {
    EditableUser,
    UserRole,
} from '@/pages/users/components/user-form-modal';
import { initials } from '@/pages/users/components/user-utils';
import { index as permissionsIndex } from '@/routes/permissions';
import { index as rolesIndex } from '@/routes/roles';
import { index as usersIndex, show as userShow } from '@/routes/users';
import type { Auth } from '@/types';

type StatusFilter = 'all' | 'active' | 'inactive';

type UserRow = EditableUser & { created_at: string };

type PageProps = {
    auth: Auth;
    users: Paginated<UserRow>;
    counts: { total: number; active: number; with_roles: number };
    roles: UserRole[];
    perPageOptions: number[];
    filters: {
        search: string | null;
        status: StatusFilter;
        per_page: number;
    };
};

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
});

function can(auth: Auth, ability: string): boolean {
    return auth.permissions.includes(ability);
}

export default function UsersIndex({
    users,
    counts,
    roles,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'account.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<UserRow | null>(null);
    const [deleting, setDeleting] = useState<UserRow | null>(null);

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 500);
    const currentSearch = filters.search || '';

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            usersIndex(),
            {
                search: next.search || undefined,
                status: next.status !== 'all' ? next.status : undefined,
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

    const statusTabs: { value: StatusFilter; label: string; count: number }[] =
        [
            { value: 'all', label: __('All'), count: counts.total },
            { value: 'active', label: __('Active'), count: counts.active },
            {
                value: 'inactive',
                label: __('Inactive'),
                count: counts.total - counts.active,
            },
        ];

    function openForm(user: UserRow | null): void {
        setEditing(user);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function toggleStatus(user: UserRow): void {
        router.patch(
            UserController.toggleStatus.url(user.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () =>
                    toast.success(
                        user.is_active
                            ? __('User deactivated.')
                            : __('User activated.'),
                    ),
            },
        );
    }

    function destroyUser(): void {
        if (!deleting) {
            return;
        }

        router.delete(UserController.destroy.url(deleting.id), {
            preserveScroll: true,
            onSuccess: () => {
                setDeleting(null);
                toast.success(__('User deleted successfully.'));
            },
        });
    }

    return (
        <>
            <Head title={__('Users')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Users')}
                    description={__(
                        'Manage application users, their assigned roles, and account status.',
                    )}
                    actions={
                        mayManage && (
                            <>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            variant="outline"
                                            className="cursor-pointer gap-2"
                                        >
                                            <ShieldCheck className="size-4" />
                                            {__('Access Control')}
                                            <ChevronDown className="size-4 text-muted-foreground" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                        align="end"
                                        className="w-48"
                                    >
                                        <DropdownMenuItem asChild>
                                            <Link
                                                href={rolesIndex()}
                                                className="cursor-pointer"
                                            >
                                                <ShieldCheck className="size-4" />
                                                {__('Roles')}
                                            </Link>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem asChild>
                                            <Link
                                                href={permissionsIndex()}
                                                className="cursor-pointer"
                                            >
                                                <KeyRound className="size-4" />
                                                {__('Permissions')}
                                            </Link>
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add User')}
                                </Button>
                            </>
                        )
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Total users')}
                        icon={<UsersIcon className="size-5" />}
                        value={counts.total}
                    />
                    <Stat
                        label={__('Active users')}
                        icon={<UserCheck className="size-5" />}
                        value={counts.active}
                        hint={__(':count inactive', {
                            count: counts.total - counts.active,
                        })}
                    />
                    <Stat
                        label={__('Users with roles')}
                        icon={<ShieldCheck className="size-5" />}
                        value={counts.with_roles}
                        hint={__(':count without a role', {
                            count: counts.total - counts.with_roles,
                        })}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search users...')}
                            />
                            <SegmentedControl
                                value={filters.status}
                                onChange={(status) => applyFilters({ status })}
                                options={statusTabs}
                            />
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={users}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[880px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('User')}</th>
                                <th className="px-6 py-3">{__('Roles')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="px-6 py-3">{__('Joined')}</th>
                                <th className="px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {users.data.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <EmptyState
                                            icon={
                                                <UsersIcon className="size-6" />
                                            }
                                            title={__(
                                                'No users found matching your search.',
                                            )}
                                            description={__(
                                                'Try another search or status.',
                                            )}
                                        />
                                    </td>
                                </tr>
                            ) : (
                                users.data.map((user) => (
                                    <tr
                                        key={user.id}
                                        onClick={() =>
                                            router.visit(userShow.url(user.id))
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className={`flex size-9 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${
                                                        user.is_active
                                                            ? 'border-primary/20 bg-primary/10 text-primary'
                                                            : 'bg-muted text-muted-foreground'
                                                    }`}
                                                >
                                                    {initials(user.name)}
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
                                        <td className="px-6 py-4">
                                            {user.roles.length > 0 ? (
                                                <div className="flex flex-wrap gap-1">
                                                    {user.roles.map((role) => (
                                                        <span
                                                            key={role.id}
                                                            className="rounded-sm border bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground"
                                                        >
                                                            {role.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-muted-foreground">
                                                    {__('No roles')}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <StatusPill
                                                active={user.is_active}
                                            />
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {dateFormatter.format(
                                                new Date(user.created_at),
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
                                                                        name: user.name,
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
                                                                onSelect={() =>
                                                                    openForm(
                                                                        user,
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Pencil className="size-4" />
                                                                {__('Edit')}
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    toggleStatus(
                                                                        user,
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                {user.is_active ? (
                                                                    <UserMinus className="size-4" />
                                                                ) : (
                                                                    <UserCheck className="size-4" />
                                                                )}
                                                                {user.is_active
                                                                    ? __(
                                                                          'Deactivate',
                                                                      )
                                                                    : __(
                                                                          'Activate',
                                                                      )}
                                                            </DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    setDeleting(
                                                                        user,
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
                <UserFormModal
                    key={formKey}
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    user={editing}
                    roles={roles}
                />
            )}

            <Dialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Delete User')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Are you sure you want to delete :name? This action cannot be undone.',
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
                            onClick={destroyUser}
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

UsersIndex.layout = {
    breadcrumbs: [
        { title: __('System'), href: '#' },
        { title: __('Users'), href: usersIndex() },
    ],
};

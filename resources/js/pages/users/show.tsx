import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    Fingerprint,
    Mail,
    MoreHorizontal,
    Pencil,
    ShieldCheck,
    Trash2,
    UserCheck,
    UserMinus,
    UserRound,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import UserController from '@/actions/App/Http/Controllers/Acl/UserController';
import {
    EmptyState,
    Metric,
    SectionCard,
    StatusPill,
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
import { UserFormModal } from '@/pages/users/components/user-form-modal';
import type {
    UserRole,
    UserWithRoles,
} from '@/pages/users/components/user-form-modal';
import { initials } from '@/pages/users/components/user-utils';
import { index as usersIndex } from '@/routes/users';
import type { Auth } from '@/types';

type PageProps = {
    auth: Auth;
    user: UserWithRoles;
    roles: UserRole[];
};

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'long',
    timeStyle: 'short',
});

const shortDateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
});

export default function UserShow({ user, roles }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = auth.permissions.includes('account.manage');

    const [isEditing, setIsEditing] = useState(false);
    const [editKey, setEditKey] = useState(0);
    const [isDeleting, setIsDeleting] = useState(false);

    function openEdit(): void {
        setEditKey((key) => key + 1);
        setIsEditing(true);
    }

    function toggleStatus(): void {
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
        router.delete(UserController.destroy.url(user.id), {
            onSuccess: () => toast.success(__('User deleted successfully.')),
        });
    }

    return (
        <>
            <Head title={__('User: :name', { name: user.name })} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <Link
                    href={usersIndex()}
                    className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" /> {__('Back to Users')}
                </Link>

                {/* Hero */}
                <section className="overflow-hidden rounded-lg border border-t-4 border-t-primary bg-card shadow-xs">
                    <div className="flex flex-col gap-6 p-6 lg:flex-row lg:items-start lg:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-primary text-base font-semibold text-primary-foreground">
                                {initials(user.name)}
                            </span>
                            <div className="min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                                        {user.name}
                                    </h1>
                                    <StatusPill active={user.is_active} />
                                </div>
                                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Mail className="size-4" />
                                    {user.email}
                                </p>
                            </div>
                        </div>

                        {mayManage && (
                            <div className="flex shrink-0 items-center gap-2">
                                <Button
                                    onClick={openEdit}
                                    className="cursor-pointer gap-2"
                                >
                                    <Pencil className="size-4" />
                                    {__('Edit')}
                                </Button>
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
                                    <DropdownMenuContent
                                        align="end"
                                        className="w-48"
                                    >
                                        <DropdownMenuItem
                                            onSelect={toggleStatus}
                                            className="cursor-pointer"
                                        >
                                            {user.is_active ? (
                                                <UserMinus className="size-4" />
                                            ) : (
                                                <UserCheck className="size-4" />
                                            )}
                                            {user.is_active
                                                ? __('Deactivate')
                                                : __('Activate')}
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            onSelect={() => setIsDeleting(true)}
                                            className="cursor-pointer text-destructive focus:text-destructive"
                                        >
                                            <Trash2 className="size-4" />
                                            {__('Delete User')}
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-px border-t bg-border lg:grid-cols-4">
                        <Metric label={__('Roles')} value={user.roles.length} />
                        <Metric
                            label={__('Status')}
                            value={
                                <span className="text-base">
                                    {user.is_active
                                        ? __('Active')
                                        : __('Inactive')}
                                </span>
                            }
                        />
                        <Metric
                            label={__('Email Verified')}
                            value={
                                <span className="text-base">
                                    {user.email_verified_at
                                        ? shortDateFormatter.format(
                                              new Date(user.email_verified_at),
                                          )
                                        : __('No')}
                                </span>
                            }
                        />
                        <Metric
                            label={__('Joined')}
                            value={
                                <span className="text-base">
                                    {shortDateFormatter.format(
                                        new Date(user.created_at),
                                    )}
                                </span>
                            }
                        />
                    </div>
                </section>

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                        <SectionCard
                            title={__('Roles & Access')}
                            icon={<ShieldCheck className="size-4" />}
                            flush
                        >
                            {user.roles.length === 0 ? (
                                <EmptyState
                                    icon={<ShieldCheck className="size-6" />}
                                    title={__('No roles assigned.')}
                                    description={__(
                                        'Assign roles from Edit to grant access to modules.',
                                    )}
                                />
                            ) : (
                                <ul className="divide-y">
                                    {user.roles.map((role) => (
                                        <li
                                            key={role.id}
                                            className="flex items-center gap-3 px-6 py-3.5"
                                        >
                                            <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
                                                <ShieldCheck className="size-4" />
                                            </span>
                                            <span className="text-sm font-medium text-foreground">
                                                {role.name}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>

                    <div className="lg:col-span-4">
                        <SectionCard
                            title={__('General Information')}
                            icon={<UserRound className="size-4" />}
                        >
                            <dl className="space-y-4 text-sm">
                                <div className="flex items-start gap-3">
                                    <Fingerprint className="mt-0.5 size-4 text-muted-foreground" />
                                    <div className="min-w-0">
                                        <dt className="text-xs text-muted-foreground">
                                            ID
                                        </dt>
                                        <dd
                                            className="truncate font-mono text-xs text-foreground"
                                            title={user.id}
                                        >
                                            {user.id}
                                        </dd>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <Mail className="mt-0.5 size-4 text-muted-foreground" />
                                    <div className="min-w-0">
                                        <dt className="text-xs text-muted-foreground">
                                            {__('Email')}
                                        </dt>
                                        <dd className="truncate font-medium text-foreground">
                                            {user.email}
                                        </dd>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <CalendarDays className="mt-0.5 size-4 text-muted-foreground" />
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            {__('Joined')}
                                        </dt>
                                        <dd className="font-medium text-foreground">
                                            {dateFormatter.format(
                                                new Date(user.created_at),
                                            )}
                                        </dd>
                                    </div>
                                </div>
                            </dl>
                        </SectionCard>
                    </div>
                </div>
            </div>

            {mayManage && (
                <UserFormModal
                    key={editKey}
                    open={isEditing}
                    onOpenChange={setIsEditing}
                    user={user}
                    roles={roles}
                />
            )}

            <Dialog open={isDeleting} onOpenChange={setIsDeleting}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Delete User')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Are you sure you want to delete :name? This action cannot be undone.',
                                { name: user.name },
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

UserShow.layout = {
    breadcrumbs: [
        { title: __('System'), href: '#' },
        { title: __('Users'), href: usersIndex() },
        { title: __('Detail'), href: '' },
    ],
};

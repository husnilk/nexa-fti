import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ChevronRight,
    Info,
    Key,
    Lock,
    Pencil,
    Shield,
} from 'lucide-react';
import { useState } from 'react';
import {
    EmptyState,
    Metric,
    SectionCard,
    tableHeadRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __, intlLocale } from '@/lib/i18n';
import { PermissionFormModal } from '@/pages/permissions/components/permission-form-modal';
import { index as permissionsIndex } from '@/routes/permissions';
import { index as rolesIndex, show as roleShow } from '@/routes/roles';
import type { Auth, Permission } from '@/types';

type PermissionRole = {
    uuid: string;
    name: string;
    is_protected: boolean;
    users_count: number;
    permissions_count: number;
};

type PageProps = {
    auth: Auth;
    permission: Permission;
    roles: PermissionRole[];
    directUsersCount: number;
};

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'long',
});

function can(auth: Auth, ability: string): boolean {
    return auth.permissions.includes(ability);
}

export default function PermissionShow({
    permission,
    roles,
    directUsersCount,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'account.manage');

    const [isEditing, setIsEditing] = useState(false);
    const [editKey, setEditKey] = useState(0);

    const usersThroughRoles = roles.reduce(
        (total, role) => total + role.users_count,
        0,
    );

    return (
        <>
            <Head title={__('Permission: :name', { name: permission.name })} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <Link
                    href={permissionsIndex()}
                    className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" /> {__('Back to Permissions')}
                </Link>

                {/* Hero */}
                <section className="overflow-hidden rounded-lg border border-t-4 border-t-primary bg-card shadow-xs">
                    <div className="flex flex-col gap-6 p-6 lg:flex-row lg:items-start lg:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                                <Key className="size-6" />
                            </span>
                            <div className="min-w-0 space-y-1.5">
                                <h1 className="font-mono text-2xl font-semibold tracking-tight text-foreground">
                                    {permission.name}
                                </h1>
                                <p className="text-sm text-muted-foreground">
                                    {permission.description ||
                                        __('No description provided.')}
                                </p>
                            </div>
                        </div>

                        {mayManage && (
                            <Button
                                onClick={() => {
                                    setEditKey((key) => key + 1);
                                    setIsEditing(true);
                                }}
                                className="shrink-0 cursor-pointer gap-2"
                            >
                                <Pencil className="size-4" />
                                {__('Edit')}
                            </Button>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-px border-t bg-border lg:grid-cols-4">
                        <Metric label={__('Roles')} value={roles.length} />
                        <Metric
                            label={__('Users via Roles')}
                            value={usersThroughRoles}
                        />
                        <Metric
                            label={__('Direct Users')}
                            value={directUsersCount}
                        />
                        <Metric
                            label={__('Category')}
                            value={
                                <span className="text-base capitalize">
                                    {permission.category || '—'}
                                </span>
                            }
                        />
                    </div>
                </section>

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Roles */}
                    <div className="lg:col-span-8">
                        <SectionCard
                            title={__('Roles using this Permission')}
                            icon={<Shield className="size-4" />}
                            flush
                        >
                            {roles.length === 0 ? (
                                <EmptyState
                                    icon={<Shield className="size-6" />}
                                    title={__(
                                        'No roles grant this permission yet.',
                                    )}
                                    description={__(
                                        'Add it to a role from Roles to grant it to users.',
                                    )}
                                    action={
                                        <Button asChild variant="outline">
                                            <Link href={rolesIndex()}>
                                                {__('Open Roles')}
                                            </Link>
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[520px] border-collapse text-left">
                                        <thead>
                                            <tr className={tableHeadRowClass}>
                                                <th className="px-6 py-3">
                                                    {__('Role')}
                                                </th>
                                                <th className="px-4 py-3 text-right">
                                                    {__('Users')}
                                                </th>
                                                <th className="px-4 py-3 text-right">
                                                    {__('Permissions')}
                                                </th>
                                                <th className="w-12 px-6 py-3">
                                                    <span className="sr-only">
                                                        {__('Open')}
                                                    </span>
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y text-sm">
                                            {roles.map((role) => (
                                                <tr
                                                    key={role.uuid}
                                                    onClick={() =>
                                                        router.visit(
                                                            roleShow.url(
                                                                role.uuid,
                                                            ),
                                                        )
                                                    }
                                                    className="group cursor-pointer transition-colors hover:bg-muted/50"
                                                >
                                                    <td className="px-6 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <span
                                                                className={`flex size-8 shrink-0 items-center justify-center rounded-md border ${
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
                                                                        {__(
                                                                            'Built-in',
                                                                        )}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-semibold text-foreground tabular-nums">
                                                        {role.users_count}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right text-foreground/80 tabular-nums">
                                                        {role.permissions_count}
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
                        </SectionCard>
                    </div>

                    {/* Details */}
                    <div className="lg:col-span-4">
                        <SectionCard
                            title={__('Permission Details')}
                            icon={<Info className="size-4" />}
                        >
                            <dl className="space-y-4 text-sm">
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        {__('Name')}
                                    </dt>
                                    <dd className="font-mono font-medium text-foreground">
                                        {permission.name}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        {__('Category')}
                                    </dt>
                                    <dd className="font-medium text-foreground capitalize">
                                        {permission.category || '—'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        {__('Guard')}
                                    </dt>
                                    <dd className="font-mono font-medium text-foreground">
                                        {permission.guard_name}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        {__('Created')}
                                    </dt>
                                    <dd className="font-medium text-foreground">
                                        {dateFormatter.format(
                                            new Date(permission.created_at),
                                        )}
                                    </dd>
                                </div>
                            </dl>
                        </SectionCard>
                    </div>
                </div>
            </div>

            {mayManage && (
                <PermissionFormModal
                    key={editKey}
                    open={isEditing}
                    onOpenChange={setIsEditing}
                    permission={permission}
                    categories={
                        permission.category ? [permission.category] : []
                    }
                />
            )}
        </>
    );
}

PermissionShow.layout = {
    breadcrumbs: [
        { title: __('System'), href: '#' },
        { title: __('Permissions'), href: permissionsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

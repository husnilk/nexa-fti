import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Circle,
    Key,
    Lock,
    Save,
    Shield,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo } from 'react';
import RoleController from '@/actions/App/Http/Controllers/Acl/RoleController';
import InputError from '@/components/input-error';
import { PageHeader, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { index as rolesIndex } from '@/routes/roles';
import type { Permission } from '@/types';
import type { Role } from '@/types/role';

type RoleFormData = {
    name: string;
    permissions: string[];
};

/**
 * Full-page create/edit form with the permission checklist grouped by category.
 */
export function RoleForm({
    role,
    permissions,
}: {
    role: Role | null;
    permissions: Permission[];
}) {
    const isEdit = role !== null;
    const isProtected = role?.is_protected ?? false;

    const form = useForm<RoleFormData>({
        name: role?.name ?? '',
        permissions:
            role?.permissions.map((permission) => permission.uuid) ?? [],
    });

    const groupedPermissions = useMemo(
        () =>
            permissions.reduce<Record<string, Permission[]>>(
                (groups, permission) => {
                    const category = permission.category || __('Uncategorized');
                    (groups[category] ??= []).push(permission);

                    return groups;
                },
                {},
            ),
        [permissions],
    );

    const selected = new Set(form.data.permissions);

    function setSelected(uuids: string[], checked: boolean): void {
        const next = new Set(form.data.permissions);
        uuids.forEach((uuid) => (checked ? next.add(uuid) : next.delete(uuid)));
        form.setData('permissions', [...next]);
    }

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        if (role) {
            form.patch(RoleController.update.url(role.uuid));
        } else {
            form.post(RoleController.store.url());
        }
    }

    const title = isEdit
        ? __('Edit Role: :name', { name: role.name })
        : __('Create New Role');

    return (
        <>
            <Head title={title} />

            <form
                onSubmit={submit}
                className="container mx-auto max-w-7xl space-y-6 px-4 py-8"
            >
                <PageHeader
                    title={title}
                    description={
                        isEdit
                            ? __('Update role name and permissions.')
                            : __(
                                  'Define name and assign permissions for this role.',
                              )
                    }
                    actions={
                        <>
                            <Button asChild variant="outline">
                                <Link href={rolesIndex()}>{__('Cancel')}</Link>
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="cursor-pointer gap-2"
                            >
                                <Save className="size-4" />
                                {isEdit ? __('Save Changes') : __('Save Role')}
                            </Button>
                        </>
                    }
                >
                    <Link
                        href={rolesIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Roles')}
                    </Link>
                </PageHeader>

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-4">
                        <div className="space-y-6 lg:sticky lg:top-8">
                            <SectionCard
                                title={__('Role Identity')}
                                icon={<Shield className="size-4" />}
                            >
                                <div className="grid gap-2">
                                    <Label htmlFor="role-name">
                                        {__('Role Name')}
                                    </Label>
                                    <Input
                                        id="role-name"
                                        value={form.data.name}
                                        onChange={(e) =>
                                            form.setData('name', e.target.value)
                                        }
                                        placeholder={__('e.g. Content Manager')}
                                        maxLength={255}
                                        readOnly={isProtected}
                                        autoFocus={!isEdit}
                                        required
                                        className={cn(
                                            isProtected && 'bg-muted/40',
                                        )}
                                    />
                                    <InputError message={form.errors.name} />
                                    {isProtected && (
                                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Lock className="size-3" />
                                            {__(
                                                'Built-in role: its name is fixed and it cannot be deleted.',
                                            )}
                                        </p>
                                    )}
                                </div>
                            </SectionCard>

                            <div className="rounded-lg border bg-card p-4 shadow-xs">
                                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                    {__('Selected permissions')}
                                </p>
                                <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                                    {selected.size}
                                    <span className="text-sm font-normal text-muted-foreground">
                                        {' '}
                                        / {permissions.length}
                                    </span>
                                </p>
                                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                    {isEdit
                                        ? __(
                                              'Modifying this role will affect all :name users immediately. Ensure you have the right permissions selected.',
                                              { name: role.name },
                                          )
                                        : __(
                                              'Roles define what users can do in the system. Be careful when granting high-level permissions.',
                                          )}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-6 lg:col-span-8">
                        <InputError message={form.errors.permissions} />
                        {Object.entries(groupedPermissions).map(
                            ([category, categoryPermissions]) => {
                                const uuids = categoryPermissions.map(
                                    (permission) => permission.uuid,
                                );
                                const selectedCount = uuids.filter((uuid) =>
                                    selected.has(uuid),
                                ).length;
                                const allSelected =
                                    selectedCount === uuids.length;

                                return (
                                    <SectionCard
                                        key={category}
                                        title={category}
                                        icon={<Key className="size-4" />}
                                        action={
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                    {selectedCount}/
                                                    {uuids.length}
                                                </span>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() =>
                                                        setSelected(
                                                            uuids,
                                                            !allSelected,
                                                        )
                                                    }
                                                    className="h-8 cursor-pointer gap-1.5 text-xs"
                                                >
                                                    {allSelected ? (
                                                        <Circle className="size-3.5" />
                                                    ) : (
                                                        <CheckCircle2 className="size-3.5" />
                                                    )}
                                                    {allSelected
                                                        ? __('Deselect All')
                                                        : __('Select All')}
                                                </Button>
                                            </div>
                                        }
                                    >
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {categoryPermissions.map(
                                                (permission) => {
                                                    const isChecked =
                                                        selected.has(
                                                            permission.uuid,
                                                        );

                                                    return (
                                                        <label
                                                            key={
                                                                permission.uuid
                                                            }
                                                            htmlFor={`permission-${permission.uuid}`}
                                                            className={cn(
                                                                'flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors',
                                                                isChecked
                                                                    ? 'border-primary/30 bg-primary/5'
                                                                    : 'hover:bg-muted/40',
                                                            )}
                                                        >
                                                            <Checkbox
                                                                id={`permission-${permission.uuid}`}
                                                                checked={
                                                                    isChecked
                                                                }
                                                                onCheckedChange={(
                                                                    checked,
                                                                ) =>
                                                                    setSelected(
                                                                        [
                                                                            permission.uuid,
                                                                        ],
                                                                        checked ===
                                                                            true,
                                                                    )
                                                                }
                                                                className="mt-0.5"
                                                            />
                                                            <span className="grid gap-1">
                                                                <span className="font-mono text-sm leading-tight font-medium text-foreground">
                                                                    {
                                                                        permission.name
                                                                    }
                                                                </span>
                                                                {permission.description && (
                                                                    <span className="line-clamp-2 text-xs text-muted-foreground">
                                                                        {
                                                                            permission.description
                                                                        }
                                                                    </span>
                                                                )}
                                                            </span>
                                                        </label>
                                                    );
                                                },
                                            )}
                                        </div>
                                    </SectionCard>
                                );
                            },
                        )}
                    </div>
                </div>
            </form>
        </>
    );
}

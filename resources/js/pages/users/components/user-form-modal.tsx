import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import UserController from '@/actions/App/Http/Controllers/Acl/UserController';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Switch } from '@/components/ui/switch';
import { __ } from '@/lib/i18n';
import type { User } from '@/types';

export type UserRole = {
    id: string;
    name: string;
};

export type UserWithRoles = User & {
    roles: UserRole[];
};

/** What the edit form needs of a user. */
export type EditableUser = Pick<User, 'id' | 'name' | 'email' | 'is_active'> & {
    roles: UserRole[];
};

type UserFormData = {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    is_active: boolean;
    roles: string[];
};

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The user to edit; omit to create a new account. */
    user?: EditableUser | null;
    roles: UserRole[];
};

/**
 * Create a user account, or edit one when `user` is given. Mount with a fresh
 * `key` per open.
 */
export function UserFormModal({ open, onOpenChange, user, roles }: Props) {
    const isEditing = Boolean(user);
    const { data, setData, post, patch, processing, errors } =
        useForm<UserFormData>({
            name: user?.name ?? '',
            email: user?.email ?? '',
            password: '',
            password_confirmation: '',
            is_active: user?.is_active ?? true,
            roles: user?.roles.map((role) => role.name) ?? [],
        });

    function toggleRole(roleName: string, checked: boolean): void {
        setData(
            'roles',
            checked
                ? [...data.roles, roleName]
                : data.roles.filter((name) => name !== roleName),
        );
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
                toast.success(
                    isEditing
                        ? __('User updated successfully.')
                        : __('User created successfully.'),
                );
            },
        };

        if (user) {
            patch(UserController.update.url(user.id), options);
        } else {
            post(UserController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEditing ? __('Edit User') : __('Add User')}
                        </DialogTitle>
                        <DialogDescription>
                            {isEditing
                                ? __(
                                      'Update account details, password, role access, and status.',
                                  )
                                : __(
                                      'Create an account with a password, roles, and status.',
                                  )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-5 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="user-name">{__('Name')}</Label>
                            <Input
                                id="user-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                maxLength={255}
                                autoFocus
                                required
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="user-email">{__('Email')}</Label>
                            <Input
                                id="user-email"
                                type="email"
                                value={data.email}
                                onChange={(e) =>
                                    setData('email', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.email} />
                        </div>
                    </div>

                    <fieldset className="space-y-3">
                        <legend className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            {__('Password')}
                        </legend>
                        {/* Columns align to the top, so the helper under the
                            new password field does not push the inputs apart. */}
                        <div className="grid items-start gap-5 sm:grid-cols-2">
                            <div className="grid content-start gap-2">
                                <Label htmlFor="user-password">
                                    {isEditing
                                        ? __('New Password')
                                        : __('Password')}
                                </Label>
                                <PasswordInput
                                    id="user-password"
                                    value={data.password}
                                    onChange={(e) =>
                                        setData('password', e.target.value)
                                    }
                                    autoComplete="new-password"
                                    required={!isEditing}
                                />
                                {isEditing && (
                                    <p className="text-xs text-muted-foreground">
                                        {__(
                                            'Leave blank to keep the current password.',
                                        )}
                                    </p>
                                )}
                            </div>

                            <div className="grid content-start gap-2">
                                <Label htmlFor="user-password-confirmation">
                                    {isEditing
                                        ? __('Confirm New Password')
                                        : __('Confirm Password')}
                                </Label>
                                <PasswordInput
                                    id="user-password-confirmation"
                                    value={data.password_confirmation}
                                    onChange={(e) =>
                                        setData(
                                            'password_confirmation',
                                            e.target.value,
                                        )
                                    }
                                    autoComplete="new-password"
                                    required={!isEditing}
                                />
                            </div>
                        </div>
                        <InputError message={errors.password} />
                    </fieldset>

                    <label
                        htmlFor="user-active"
                        className="flex cursor-pointer items-center justify-between gap-4 rounded-md border bg-muted/40 px-4 py-3"
                    >
                        <span>
                            <span className="block text-sm font-medium text-foreground">
                                {__('Active status')}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                {__(
                                    'Turn this off to prevent the account from accessing the application.',
                                )}
                            </span>
                        </span>
                        <Switch
                            id="user-active"
                            checked={data.is_active}
                            onCheckedChange={(checked) =>
                                setData('is_active', checked)
                            }
                        />
                    </label>
                    <InputError message={errors.is_active} />

                    <fieldset className="space-y-3">
                        <legend className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            {__('Roles')}
                        </legend>
                        {roles.length === 0 ? (
                            <p className="rounded-md border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                                {__('No roles available yet.')}
                            </p>
                        ) : (
                            <div className="grid max-h-64 gap-2 overflow-y-auto rounded-md border bg-muted/40 p-3 sm:grid-cols-2">
                                {roles.map((role) => (
                                    <label
                                        key={role.id}
                                        htmlFor={`user-role-${role.id}`}
                                        className="flex cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-background"
                                    >
                                        <Checkbox
                                            id={`user-role-${role.id}`}
                                            checked={data.roles.includes(
                                                role.name,
                                            )}
                                            onCheckedChange={(checked) =>
                                                toggleRole(
                                                    role.name,
                                                    checked === true,
                                                )
                                            }
                                        />
                                        {role.name}
                                    </label>
                                ))}
                            </div>
                        )}
                        <InputError message={errors.roles} />
                    </fieldset>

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
                            disabled={processing}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEditing ? __('Save Changes') : __('Create User')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

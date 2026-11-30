import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import PermissionController from '@/actions/App/Http/Controllers/Acl/PermissionController';
import InputError from '@/components/input-error';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import type { Permission } from '@/types';

type PermissionFormData = {
    name: string;
    guard_name: string;
    category: string;
    description: string;
};

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    permission: Permission | null;
    /** Existing categories, offered as suggestions. */
    categories: string[];
};

/**
 * Create or edit a permission. Mount with a fresh `key` per open.
 */
export function PermissionFormModal({
    open,
    onOpenChange,
    permission,
    categories,
}: Props) {
    const isEdit = permission !== null;

    const { data, setData, post, patch, processing, errors } =
        useForm<PermissionFormData>({
            name: permission?.name ?? '',
            guard_name: permission?.guard_name ?? 'web',
            category: permission?.category ?? '',
            description: permission?.description ?? '',
        });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
                toast.success(
                    isEdit
                        ? __('Permission updated successfully.')
                        : __('Permission created successfully.'),
                );
            },
        };

        if (permission) {
            patch(PermissionController.update.url(permission.uuid), options);
        } else {
            post(PermissionController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Permission')
                                : __('Create Permission')}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? __('Update the permission name or guard.')
                                : __(
                                      'Add a new permission ability for the application.',
                                  )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-5 sm:grid-cols-3">
                        <div className="grid gap-2 sm:col-span-2">
                            <Label htmlFor="permission-name">
                                {__('Permission name')}
                            </Label>
                            <Input
                                id="permission-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder="posts.create"
                                autoComplete="off"
                                autoFocus
                                required
                                className="font-mono"
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="permission-guard">
                                {__('Guard')}
                            </Label>
                            <Input
                                id="permission-guard"
                                value={data.guard_name}
                                onChange={(e) =>
                                    setData('guard_name', e.target.value)
                                }
                                autoComplete="off"
                                required
                                className="font-mono"
                            />
                            <InputError message={errors.guard_name} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="permission-category">
                            {__('Category')}
                        </Label>
                        <Input
                            id="permission-category"
                            value={data.category}
                            onChange={(e) =>
                                setData('category', e.target.value)
                            }
                            placeholder={__('Posts')}
                            autoComplete="off"
                            list="permission-categories"
                        />
                        <datalist id="permission-categories">
                            {categories.map((category) => (
                                <option key={category} value={category} />
                            ))}
                        </datalist>
                        <InputError message={errors.category} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="permission-description">
                            {__('Description')}
                        </Label>
                        <Textarea
                            id="permission-description"
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder={__('Allow user to create posts')}
                            rows={3}
                        />
                        <InputError message={errors.description} />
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
                            disabled={processing}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Permission')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

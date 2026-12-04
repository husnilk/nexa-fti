import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import OrganizationController from '@/actions/App/Http/Controllers/Acl/OrganizationController';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import type {
    Organization,
    OrganizationParentOption,
    OrganizationTypeOption,
} from '@/types/organization';

type OrganizationFormData = {
    parent_id: string | null;
    organization_type_id: string;
    name: string;
    code: string;
    is_active: boolean;
    description: string;
};

const NO_PARENT = 'none';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    organization: Organization | null;
    /** Parent preselected when adding a sub-organization. */
    defaultParentId?: string | null;
    organizationTypes: OrganizationTypeOption[];
    parentOptions: OrganizationParentOption[];
};

/**
 * Create or edit an organization. Mount with a fresh `key` per open.
 */
export function OrganizationFormModal({
    open,
    onOpenChange,
    organization,
    defaultParentId = null,
    organizationTypes,
    parentOptions,
}: Props) {
    const isEdit = organization !== null;

    const { data, setData, post, patch, processing, errors } =
        useForm<OrganizationFormData>({
            parent_id: organization?.parent_id ?? defaultParentId,
            organization_type_id: organization?.organization_type_id ?? '',
            name: organization?.name ?? '',
            code: organization?.code ?? '',
            is_active: organization?.is_active ?? true,
            description: organization?.description ?? '',
        });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
                toast.success(
                    isEdit
                        ? __('Organization updated successfully.')
                        : __('Organization created successfully.'),
                );
            },
        };

        if (organization) {
            patch(OrganizationController.update.url(organization.id), options);
        } else {
            post(OrganizationController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Organization')
                                : __('Create Organization')}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? __(
                                      'Update the organization details and hierarchy.',
                                  )
                                : __(
                                      'Add a new organization and place it within the institutional hierarchy.',
                                  )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-5 sm:grid-cols-3">
                        <div className="grid gap-2 sm:col-span-2">
                            <Label htmlFor="organization-name">
                                {__('Name')}
                            </Label>
                            <Input
                                id="organization-name"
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
                            <Label htmlFor="organization-code">
                                {__('Code')}
                            </Label>
                            <Input
                                id="organization-code"
                                value={data.code}
                                onChange={(e) =>
                                    setData('code', e.target.value)
                                }
                                maxLength={255}
                                required
                                className="font-mono"
                            />
                            <InputError message={errors.code} />
                        </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="organization-type">
                                {__('Type')}
                            </Label>
                            <Select
                                value={data.organization_type_id}
                                onValueChange={(value) =>
                                    setData('organization_type_id', value)
                                }
                            >
                                <SelectTrigger
                                    id="organization-type"
                                    className="w-full"
                                >
                                    <SelectValue
                                        placeholder={__('Select a type')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {organizationTypes.map((type) => (
                                        <SelectItem
                                            key={type.id}
                                            value={type.id}
                                        >
                                            {__(':name (Level :level)', {
                                                name: type.name,
                                                level: type.level,
                                            })}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.organization_type_id} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="organization-parent">
                                {__('Parent Organization')}
                            </Label>
                            <Select
                                value={data.parent_id ?? NO_PARENT}
                                onValueChange={(value) =>
                                    setData(
                                        'parent_id',
                                        value === NO_PARENT ? null : value,
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="organization-parent"
                                    className="w-full"
                                >
                                    <SelectValue
                                        placeholder={__('Select a parent')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NO_PARENT}>
                                        {__('None')}
                                    </SelectItem>
                                    {parentOptions
                                        .filter(
                                            (option) =>
                                                option.id !== organization?.id,
                                        )
                                        .map((option) => (
                                            <SelectItem
                                                key={option.id}
                                                value={option.id}
                                            >
                                                {option.name}
                                            </SelectItem>
                                        ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.parent_id} />
                        </div>
                    </div>

                    <div className="grid gap-3">
                        <label
                            htmlFor="organization-active"
                            className="flex cursor-pointer items-center justify-between gap-4 rounded-md border bg-muted/40 px-4 py-3"
                        >
                            <span>
                                <span className="block text-sm font-medium text-foreground">
                                    {__('Active')}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    {__(
                                        'Inactive units stay in history but are hidden from new assignments.',
                                    )}
                                </span>
                            </span>
                            <Switch
                                id="organization-active"
                                checked={data.is_active}
                                onCheckedChange={(checked) =>
                                    setData('is_active', checked)
                                }
                            />
                        </label>
                    </div>
                    <InputError message={errors.is_active} />

                    <div className="grid gap-2">
                        <Label htmlFor="organization-description">
                            {__('Description')}
                        </Label>
                        <Textarea
                            id="organization-description"
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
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
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Organization')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

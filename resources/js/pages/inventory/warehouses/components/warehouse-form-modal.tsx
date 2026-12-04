import { useForm } from '@inertiajs/react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect } from 'react';
import WarehouseController from '@/actions/App/Http/Controllers/Inventory/WarehouseController';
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
import type { Warehouse } from '@/types';

type WarehouseFormData = {
    organization_id: string;
    code: string;
    name: string;
    description: string;
    is_active: boolean;
};

/** The fields of a warehouse the form edits. */
export type EditableWarehouse = Pick<
    Warehouse,
    'id' | 'name' | 'code' | 'organization_id' | 'description' | 'is_active'
>;

function toFormData(warehouse?: EditableWarehouse | null): WarehouseFormData {
    return {
        organization_id: warehouse?.organization_id ?? '',
        code: warehouse?.code ?? '',
        name: warehouse?.name ?? '',
        description: warehouse?.description ?? '',
        is_active: warehouse?.is_active ?? true,
    };
}

function Field({
    id,
    label,
    required = false,
    error,
    className,
    children,
}: {
    id: string;
    label: string;
    required?: boolean;
    error?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={className ?? 'space-y-1.5'}>
            <Label htmlFor={id}>
                {label}
                {required && <span className="text-destructive"> *</span>}
            </Label>
            {children}
            <InputError message={error} />
        </div>
    );
}

/**
 * Create or edit a warehouse in a dialog, like the employee form.
 */
export function WarehouseFormModal({
    open,
    onOpenChange,
    warehouse,
    organizations,
    onSuccess,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    warehouse: EditableWarehouse | null;
    organizations: { id: string; name: string }[];
    onSuccess?: () => void;
}) {
    const isEdit = !!warehouse;
    const { data, setData, post, patch, processing, errors, clearErrors } =
        useForm<WarehouseFormData>(toFormData(warehouse));

    useEffect(() => {
        if (open) {
            setData(toFormData(warehouse));
            clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, warehouse]);

    function handleSubmit(event: FormEvent): void {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
                onSuccess?.();
            },
        };

        if (isEdit) {
            patch(WarehouseController.update.url(warehouse.id), options);
        } else {
            post(WarehouseController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto p-0 sm:max-w-2xl">
                <form onSubmit={handleSubmit}>
                    <DialogHeader className="border-b p-6 pb-4">
                        <DialogTitle className="text-xl font-bold">
                            {isEdit
                                ? __('Edit Warehouse: :name', {
                                      name: warehouse.name,
                                  })
                                : __('Add Warehouse')}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? __('Update the warehouse details.')
                                : __('Create a new storage location.')}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-6 p-6">
                        <div className="space-y-4 rounded-lg border bg-card/50 p-5 shadow-xs">
                            <h3 className="border-b pb-2 text-base font-semibold text-foreground">
                                {__('Warehouse Information')}
                            </h3>
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <Field
                                    id="warehouse-code"
                                    label={__('Code')}
                                    required
                                    error={errors.code}
                                >
                                    <Input
                                        id="warehouse-code"
                                        placeholder={__('e.g. WH-FTI-01')}
                                        value={data.code}
                                        onChange={(event) =>
                                            setData('code', event.target.value)
                                        }
                                    />
                                </Field>
                                <Field
                                    id="warehouse-name"
                                    label={__('Name')}
                                    required
                                    error={errors.name}
                                >
                                    <Input
                                        id="warehouse-name"
                                        placeholder={__(
                                            'e.g. Faculty Main Warehouse',
                                        )}
                                        value={data.name}
                                        onChange={(event) =>
                                            setData('name', event.target.value)
                                        }
                                    />
                                </Field>
                                <Field
                                    id="warehouse-organization_id"
                                    label={__('Organization Unit')}
                                    required
                                    error={errors.organization_id}
                                    className="space-y-1.5 md:col-span-2"
                                >
                                    <Select
                                        value={data.organization_id}
                                        onValueChange={(value) =>
                                            setData('organization_id', value)
                                        }
                                    >
                                        <SelectTrigger id="warehouse-organization_id">
                                            <SelectValue
                                                placeholder={__(
                                                    'Select organization',
                                                )}
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {organizations.map(
                                                (organization) => (
                                                    <SelectItem
                                                        key={organization.id}
                                                        value={organization.id}
                                                    >
                                                        {organization.name}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field
                                    id="warehouse-description"
                                    label={__('Description')}
                                    error={errors.description}
                                    className="space-y-1.5 md:col-span-2"
                                >
                                    <Textarea
                                        id="warehouse-description"
                                        rows={3}
                                        value={data.description}
                                        onChange={(event) =>
                                            setData(
                                                'description',
                                                event.target.value,
                                            )
                                        }
                                    />
                                </Field>
                                <div className="flex items-center justify-between gap-4 rounded-md border p-4 md:col-span-2">
                                    <div className="space-y-0.5">
                                        <Label htmlFor="warehouse-is_active">
                                            {__('Active')}
                                        </Label>
                                        <p className="text-xs text-muted-foreground">
                                            {__(
                                                'Inactive warehouses are kept for history but not used for new stock.',
                                            )}
                                        </p>
                                    </div>
                                    <Switch
                                        id="warehouse-is_active"
                                        checked={data.is_active}
                                        onCheckedChange={(checked) =>
                                            setData('is_active', checked)
                                        }
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <DialogFooter className="border-t bg-muted/20 p-6 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            {__('Cancel')}
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing
                                ? isEdit
                                    ? __('Saving Changes...')
                                    : __('Creating...')
                                : isEdit
                                  ? __('Save Changes')
                                  : __('Create Warehouse')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

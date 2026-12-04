import { useForm } from '@inertiajs/react';
import { Send } from 'lucide-react';
import type { FormEvent } from 'react';
import InventoryRequestController from '@/actions/App/Http/Controllers/Inventory/InventoryRequestController';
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
import { Label } from '@/components/ui/label';
import { __ } from '@/lib/i18n';
import type { ItemLine } from '@/pages/inventory/procurements/components/item-lines-editor';
import {
    blankLine,
    ItemLinesEditor,
} from '@/pages/inventory/procurements/components/item-lines-editor';
import { toPickerPeople } from '@/pages/inventory/procurements/components/workflow-utils';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import type {
    InventoryItemOption,
    InventoryPerson,
    InventoryRequest,
} from '@/types';

/**
 * Ask for items from stock, or change a pending request. Approvers can file on
 * someone else's behalf; everyone else requests for themselves. Mount with a
 * fresh `key` per open.
 */
export function RequestFormModal({
    open,
    onOpenChange,
    inventoryRequest,
    itemOptions,
    employeeOptions,
    actingEmployeeId,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    inventoryRequest: InventoryRequest | null;
    itemOptions: InventoryItemOption[];
    /** Empty unless the user may file for others. */
    employeeOptions: InventoryPerson[];
    actingEmployeeId: string | null;
}) {
    const mayChooseRequester = employeeOptions.length > 0;

    const { data, setData, post, patch, processing, errors } = useForm<{
        employee_id: string;
        items: ItemLine[];
    }>({
        employee_id: inventoryRequest?.employee_id ?? actingEmployeeId ?? '',
        items: inventoryRequest?.inventory_request_items?.length
            ? inventoryRequest.inventory_request_items.map((line) => ({
                  item_id: line.item_id ?? '',
                  quantity: line.quantity,
                  specification: line.specification ?? '',
              }))
            : [blankLine(true)],
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (inventoryRequest) {
            patch(
                InventoryRequestController.update.url(inventoryRequest.id),
                options,
            );
        } else {
            post(InventoryRequestController.store.url(), options);
        }
    }

    const formErrors = errors as Partial<Record<string, string>>;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {inventoryRequest
                                ? __('Edit Request')
                                : __('New Inventory Request')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'The items you need from the store. An approver reviews the request before it is issued.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    {mayChooseRequester ? (
                        <div className="grid gap-2">
                            <Label htmlFor="request-employee">
                                {__('Requested By')}
                            </Label>
                            <PersonCombobox
                                id="request-employee"
                                people={toPickerPeople(employeeOptions)}
                                value={data.employee_id}
                                onChange={(value) =>
                                    setData('employee_id', value)
                                }
                            />
                            <InputError message={errors.employee_id} />
                        </div>
                    ) : (
                        <InputError message={errors.employee_id} />
                    )}

                    <div className="grid gap-2">
                        <Label>{__('Items')}</Label>
                        <ItemLinesEditor
                            items={itemOptions}
                            lines={data.items}
                            onChange={(lines) => setData('items', lines)}
                            errors={formErrors}
                            withSpecification
                            warnAboveStock
                        />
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
                            <Send className="size-4" />
                            {inventoryRequest
                                ? __('Save')
                                : __('Submit Request')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

import { useForm } from '@inertiajs/react';
import { FilePen, Send } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import InventoryProcurementController from '@/actions/App/Http/Controllers/Inventory/InventoryProcurementController';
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
import { __ } from '@/lib/i18n';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import type {
    InventoryItemOption,
    InventoryPerson,
    InventoryProcurement,
} from '@/types';
import type { ItemLine } from './item-lines-editor';
import { blankLine, ItemLinesEditor } from './item-lines-editor';
import { personOf, toPickerPeople } from './workflow-utils';

type Intent = 'draft' | 'submitted';

/**
 * Raise or change a procurement: a title, who prepared it and the items to
 * buy. It can be kept as a draft or submitted for approval. Mount with a fresh
 * `key` per open.
 */
export function ProcurementFormModal({
    open,
    onOpenChange,
    procurement,
    itemOptions,
    employeeOptions,
    actingEmployeeId,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    procurement: InventoryProcurement | null;
    itemOptions: InventoryItemOption[];
    employeeOptions: InventoryPerson[];
    actingEmployeeId: string | null;
}) {
    const [intent, setIntent] = useState<Intent>('submitted');
    const creator = personOf(procurement?.created_by);

    const { data, setData, post, patch, transform, processing, errors } =
        useForm<{
            title: string;
            created_by: string;
            items: ItemLine[];
        }>({
            title: procurement?.title ?? '',
            created_by:
                creator?.id ??
                (typeof procurement?.created_by === 'string'
                    ? procurement.created_by
                    : (actingEmployeeId ?? '')),
            items: procurement?.inventory_procurement_items?.length
                ? procurement.inventory_procurement_items.map((line) => ({
                      item_id: line.item_id ?? '',
                      quantity: line.quantity,
                  }))
                : [blankLine()],
        });

    function submit(chosen: Intent): void {
        setIntent(chosen);
        transform((values) => ({ ...values, status: chosen }));

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (procurement) {
            patch(
                InventoryProcurementController.update.url(procurement.id),
                options,
            );
        } else {
            post(InventoryProcurementController.store.url(), options);
        }
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();
        submit('submitted');
    }

    const formErrors = errors as Partial<Record<string, string>>;
    const isSubmittedAlready = procurement?.status === 'submitted';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {procurement
                                ? __('Edit Procurement')
                                : __('New Procurement')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'What needs to be bought and how many. Approvers review it once it is submitted.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="procurement-title">{__('Title')}</Label>
                        <Input
                            id="procurement-title"
                            value={data.title}
                            maxLength={255}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder={__(
                                'e.g. Office supplies for the new semester',
                            )}
                            required
                        />
                        <InputError message={errors.title} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="procurement-creator">
                            {__('Prepared By')}
                        </Label>
                        <PersonCombobox
                            id="procurement-creator"
                            people={toPickerPeople(employeeOptions)}
                            value={data.created_by}
                            onChange={(value) => setData('created_by', value)}
                        />
                        <InputError message={errors.created_by} />
                    </div>

                    <div className="grid gap-2">
                        <Label>{__('Items')}</Label>
                        <ItemLinesEditor
                            items={itemOptions}
                            lines={data.items}
                            onChange={(lines) => setData('items', lines)}
                            errors={formErrors}
                        />
                    </div>

                    <InputError message={formErrors.status} />

                    <DialogFooter className="gap-2 sm:gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        {!isSubmittedAlready && (
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => submit('draft')}
                                disabled={processing}
                                className="cursor-pointer gap-2"
                            >
                                <FilePen className="size-4" />
                                {processing && intent === 'draft'
                                    ? __('Saving...')
                                    : __('Save as Draft')}
                            </Button>
                        )}
                        <Button
                            type="submit"
                            disabled={processing}
                            className="cursor-pointer gap-2"
                        >
                            <Send className="size-4" />
                            {isSubmittedAlready
                                ? __('Save')
                                : __('Submit for Approval')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

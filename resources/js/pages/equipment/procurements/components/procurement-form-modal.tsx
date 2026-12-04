import { useForm } from '@inertiajs/react';
import { FilePen, Send } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import EquipmentProcurementController from '@/actions/App/Http/Controllers/EquipmentProcurementController';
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
import {
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import type {
    EquipmentProcurementRecord,
    ProcurementModelOption,
} from '@/types';
import type { ModelLine } from './model-lines-editor';
import { blankLine, ModelLinesEditor } from './model-lines-editor';

type Intent = 'draft' | 'pending';

/**
 * Raise or change an equipment procurement: what is needed, why, and the
 * models to buy. It can be kept as a draft or submitted for approval. Mount
 * with a fresh `key` per open.
 */
export function ProcurementFormModal({
    open,
    onOpenChange,
    procurement,
    modelOptions,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    procurement: EquipmentProcurementRecord | null;
    modelOptions: ProcurementModelOption[];
}) {
    const [intent, setIntent] = useState<Intent>('pending');

    const { data, setData, post, patch, transform, processing, errors } =
        useForm<{
            title: string;
            description: string;
            request_date: string;
            items: ModelLine[];
        }>({
            title: procurement?.title ?? '',
            description: procurement?.description ?? '',
            request_date: procurement
                ? dateOf(procurement.request_date)
                : todayString(),
            items: procurement?.equipment_procurement_items?.length
                ? procurement.equipment_procurement_items.map((line) => ({
                      equipment_model_id: line.equipment_model_id ?? '',
                      quantity: line.quantity,
                      estimated_unit_price:
                          line.estimated_unit_price === null
                              ? ''
                              : Number(line.estimated_unit_price),
                      specification: line.specification ?? '',
                  }))
                : [blankLine()],
        });

    function submit(chosen: Intent): void {
        setIntent(chosen);
        transform((values) => ({
            ...values,
            status: chosen,
            items: values.items.map((line) => ({
                ...line,
                estimated_unit_price:
                    line.estimated_unit_price === ''
                        ? null
                        : line.estimated_unit_price,
            })),
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (procurement) {
            patch(
                EquipmentProcurementController.update.url(procurement.id),
                options,
            );
        } else {
            post(EquipmentProcurementController.store.url(), options);
        }
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();
        submit('pending');
    }

    const formErrors = errors as Partial<Record<string, string>>;
    const isPendingAlready = procurement?.status === 'pending';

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
                                'Which equipment needs to be bought and how many. It is reviewed once it is submitted.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-[1fr_11rem]">
                        <div className="grid gap-2">
                            <Label htmlFor="procurement-title">
                                {__('Title')}
                            </Label>
                            <Input
                                id="procurement-title"
                                value={data.title}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('title', e.target.value)
                                }
                                placeholder={__(
                                    'e.g. Laptops for the new computer lab',
                                )}
                                required
                            />
                            <InputError message={errors.title} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="procurement-date">
                                {__('Request Date')}
                            </Label>
                            <Input
                                id="procurement-date"
                                type="date"
                                value={data.request_date}
                                onChange={(e) =>
                                    setData('request_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.request_date} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="procurement-description">
                            {__('Description / Justification')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="procurement-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder={__(
                                'Why the equipment is needed and who will use it.',
                            )}
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="grid gap-2">
                        <Label>{__('Items')}</Label>
                        <ModelLinesEditor
                            models={modelOptions}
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
                        {!isPendingAlready && (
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
                            {isPendingAlready
                                ? __('Save')
                                : __('Submit for Approval')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

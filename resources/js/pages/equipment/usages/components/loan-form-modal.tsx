import { useForm } from '@inertiajs/react';
import { Save, Send } from 'lucide-react';
import type { FormEvent } from 'react';
import EquipmentUsageController from '@/actions/App/Http/Controllers/EquipmentUsageController';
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
import type { EquipmentLoan, EquipmentOption } from '@/types';
import { EquipmentCombobox, wallClock } from './equipment-flow-utils';

/**
 * Ask to borrow a piece of available equipment, or change a request that is
 * still waiting. Mount with a fresh `key` per open.
 */
export function LoanFormModal({
    open,
    onOpenChange,
    loan,
    equipment,
    initialEquipmentId = '',
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    loan: EquipmentLoan | null;
    equipment: EquipmentOption[];
    /** Preselect a piece of equipment on a new request. */
    initialEquipmentId?: string;
}) {
    const { data, setData, post, put, processing, errors } = useForm({
        equipment_id:
            loan?.equipment_id ??
            (equipment.some((option) => option.id === initialEquipmentId)
                ? initialEquipmentId
                : ''),
        planned_start_date: wallClock(loan?.planned_start_date),
        planned_return_date: wallClock(loan?.planned_return_date),
        purpose: loan?.purpose ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (loan) {
            put(EquipmentUsageController.update.url(loan.id), options);
        } else {
            post(EquipmentUsageController.store.url(), options);
        }
    }

    const isComplete =
        data.equipment_id !== '' &&
        data.planned_start_date !== '' &&
        data.planned_return_date !== '';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {loan
                                ? __('Edit Loan Request')
                                : __('Request Equipment Loan')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Choose available equipment and when you need it. The loan starts once an equipment manager approves it.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="loan-equipment">
                            {__('Equipment')}
                        </Label>
                        <EquipmentCombobox
                            id="loan-equipment"
                            equipment={equipment}
                            value={data.equipment_id}
                            onChange={(value) => setData('equipment_id', value)}
                        />
                        {equipment.length === 0 && (
                            <p className="text-xs text-muted-foreground">
                                {__('No equipment is available right now.')}
                            </p>
                        )}
                        <InputError message={errors.equipment_id} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="loan-start">
                                {__('Planned Start')}
                            </Label>
                            <Input
                                id="loan-start"
                                type="datetime-local"
                                value={data.planned_start_date}
                                onChange={(e) =>
                                    setData(
                                        'planned_start_date',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                            <InputError message={errors.planned_start_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="loan-return">
                                {__('Planned Return')}
                            </Label>
                            <Input
                                id="loan-return"
                                type="datetime-local"
                                value={data.planned_return_date}
                                min={data.planned_start_date || undefined}
                                onChange={(e) =>
                                    setData(
                                        'planned_return_date',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                            <InputError message={errors.planned_return_date} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="loan-purpose">{__('Purpose')}</Label>
                        <Textarea
                            id="loan-purpose"
                            rows={3}
                            maxLength={1000}
                            value={data.purpose}
                            onChange={(e) => setData('purpose', e.target.value)}
                            placeholder={__(
                                'e.g. Projector for the thesis defense in Room 2.1',
                            )}
                        />
                        <InputError message={errors.purpose} />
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
                            disabled={processing || !isComplete}
                            className="cursor-pointer gap-2"
                        >
                            {loan ? (
                                <Save className="size-4" />
                            ) : (
                                <Send className="size-4" />
                            )}
                            {loan ? __('Save') : __('Submit Request')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

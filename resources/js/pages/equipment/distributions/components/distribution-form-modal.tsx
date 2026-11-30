import { useForm } from '@inertiajs/react';
import { Save, Send } from 'lucide-react';
import type { FormEvent } from 'react';
import EquipmentDistributionController from '@/actions/App/Http/Controllers/EquipmentDistributionController';
import InputError from '@/components/input-error';
import { SegmentedControl } from '@/components/management-ui';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import {
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import { EquipmentCombobox } from '@/pages/equipment/usages/components/equipment-flow-utils';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import type {
    EquipmentDistributionOptions,
    EquipmentDistributionRecord,
} from '@/types';

type Recipient = 'employee' | 'room';

/**
 * Hand a free piece of equipment to an employee or to a room, or change a
 * distribution the recipient has not answered yet. Mount with a fresh `key`
 * per open.
 */
export function DistributionFormModal({
    open,
    onOpenChange,
    distribution,
    options,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    distribution: EquipmentDistributionRecord | null;
    options: EquipmentDistributionOptions;
}) {
    const { data, setData, transform, post, put, processing, errors } = useForm(
        {
            recipient: (distribution?.room_id
                ? 'room'
                : 'employee') as Recipient,
            equipment_id: distribution?.equipment_id ?? '',
            employee_id: distribution?.employee_id ?? '',
            room_id: distribution?.room_id ?? '',
            assigned_date: distribution
                ? dateOf(distribution.assigned_date)
                : todayString(),
            notes: distribution?.notes ?? '',
        },
    );

    // Only the chosen kind of recipient is sent; the other is cleared.
    transform(({ recipient, ...values }) => ({
        ...values,
        employee_id: recipient === 'employee' ? values.employee_id : null,
        room_id: recipient === 'room' ? values.room_id : null,
    }));

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const visitOptions = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (distribution) {
            put(
                EquipmentDistributionController.update.url(distribution.id),
                visitOptions,
            );
        } else {
            post(EquipmentDistributionController.store.url(), visitOptions);
        }
    }

    // A distribution being edited keeps its equipment on offer.
    const equipment =
        distribution?.equipment &&
        !options.equipment.some(
            (option) => option.id === distribution.equipment_id,
        )
            ? [
                  {
                      id: distribution.equipment.id,
                      equipment_number: distribution.equipment.equipment_number,
                      serial_number: distribution.equipment.serial_number,
                      model: [
                          distribution.equipment.equipment_model?.brand,
                          distribution.equipment.equipment_model?.model_name,
                      ]
                          .filter(Boolean)
                          .join(' '),
                  },
                  ...options.equipment,
              ]
            : options.equipment;

    const hasRecipient =
        data.recipient === 'employee'
            ? data.employee_id !== ''
            : data.room_id !== '';
    const isComplete =
        data.equipment_id !== '' && data.assigned_date !== '' && hasRecipient;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {distribution
                                ? __('Edit Distribution')
                                : __('Distribute Equipment')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Hand equipment to an employee or place it in a room. The recipient confirms that it arrived.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="distribution-equipment">
                            {__('Equipment')}
                        </Label>
                        <EquipmentCombobox
                            id="distribution-equipment"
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

                    <div className="grid gap-2">
                        <Label>{__('Recipient')}</Label>
                        <SegmentedControl<Recipient>
                            value={data.recipient}
                            onChange={(value) => setData('recipient', value)}
                            options={[
                                { value: 'employee', label: __('Employee') },
                                { value: 'room', label: __('Room') },
                            ]}
                        />
                        {data.recipient === 'employee' ? (
                            <>
                                <PersonCombobox
                                    id="distribution-employee"
                                    people={options.employees}
                                    value={data.employee_id}
                                    onChange={(value) =>
                                        setData('employee_id', value)
                                    }
                                />
                                <InputError message={errors.employee_id} />
                            </>
                        ) : (
                            <>
                                <Select
                                    value={data.room_id}
                                    onValueChange={(value) =>
                                        setData('room_id', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="distribution-room"
                                        aria-label={__('Room')}
                                    >
                                        <SelectValue
                                            placeholder={__('Choose a room')}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {options.rooms.map((room) => (
                                            <SelectItem
                                                key={room.id}
                                                value={room.id}
                                            >
                                                {room.name}
                                                <span className="ml-1 font-mono text-xs text-muted-foreground">
                                                    {room.code}
                                                </span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <p className="text-xs text-muted-foreground">
                                    {__(
                                        "The room's responsible employee confirms the equipment.",
                                    )}
                                </p>
                                <InputError message={errors.room_id} />
                            </>
                        )}
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="distribution-date">
                            {__('Assigned Date')}
                        </Label>
                        <Input
                            id="distribution-date"
                            type="date"
                            value={data.assigned_date}
                            onChange={(e) =>
                                setData('assigned_date', e.target.value)
                            }
                            required
                        />
                        <InputError message={errors.assigned_date} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="distribution-notes">
                            {__('Notes')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="distribution-notes"
                            rows={3}
                            maxLength={1000}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                        />
                        <InputError message={errors.notes} />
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
                            {distribution ? (
                                <Save className="size-4" />
                            ) : (
                                <Send className="size-4" />
                            )}
                            {distribution ? __('Save') : __('Distribute')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

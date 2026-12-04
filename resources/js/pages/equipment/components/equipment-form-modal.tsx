import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import {
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import type {
    Equipment,
    EquipmentCondition,
    EquipmentModelOption,
    EquipmentStatus,
} from '@/types';
import {
    equipmentConditionLabels,
    equipmentStatusLabels,
    modelLabel,
} from './equipment-utils';

/**
 * Add or edit one equipment unit. Choosing a model fills in its default
 * useful life when none was typed. Mount with a fresh `key` per open.
 */
export function EquipmentFormModal({
    open,
    onOpenChange,
    equipment,
    equipmentModels,
    statuses,
    conditions,
    defaultModelId = '',
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    equipment: Equipment | null;
    equipmentModels: EquipmentModelOption[];
    statuses: EquipmentStatus[];
    conditions: EquipmentCondition[];
    /** The model preselected when adding a unit from a model's page. */
    defaultModelId?: string;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        equipment_model_id: equipment?.equipment_model_id ?? defaultModelId,
        equipment_number: equipment?.equipment_number ?? '',
        serial_number: equipment?.serial_number ?? '',
        acquisition_date: equipment?.acquisition_date
            ? dateOf(equipment.acquisition_date)
            : '',
        acquisition_cost: equipment?.acquisition_cost ?? '',
        residual_value: equipment?.residual_value ?? '',
        useful_life: equipment?.useful_life
            ? String(equipment.useful_life)
            : '',
        condition: (equipment?.condition ?? 'good') as EquipmentCondition,
        status: (equipment?.status ?? 'available') as EquipmentStatus,
        notes: equipment?.notes ?? '',
    });

    function chooseModel(modelId: string): void {
        const model = equipmentModels.find((option) => option.id === modelId);

        setData((current) => ({
            ...current,
            equipment_model_id: modelId,
            useful_life:
                current.useful_life === '' && model?.default_useful_life
                    ? String(model.default_useful_life)
                    : current.useful_life,
        }));
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (equipment) {
            patch(EquipmentController.update.url(equipment.id), options);
        } else {
            post(EquipmentController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {equipment
                                ? __('Edit Equipment')
                                : __('Add Equipment')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'One physical unit: its model, identifying numbers, value and current state.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="equipment-model">{__('Model')}</Label>
                        <Select
                            value={data.equipment_model_id}
                            onValueChange={chooseModel}
                        >
                            <SelectTrigger id="equipment-model">
                                <SelectValue
                                    placeholder={__('Select a model')}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                {equipmentModels.map((model) => (
                                    <SelectItem key={model.id} value={model.id}>
                                        {modelLabel(model)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <InputError message={errors.equipment_model_id} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="equipment-number">
                                {__('Equipment Number')}
                            </Label>
                            <Input
                                id="equipment-number"
                                value={data.equipment_number}
                                maxLength={100}
                                onChange={(e) =>
                                    setData('equipment_number', e.target.value)
                                }
                                placeholder="EQ-2026-001"
                                required
                            />
                            <InputError message={errors.equipment_number} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="equipment-serial">
                                {__('Serial Number')}
                            </Label>
                            <Input
                                id="equipment-serial"
                                value={data.serial_number}
                                maxLength={100}
                                onChange={(e) =>
                                    setData('serial_number', e.target.value)
                                }
                            />
                            <InputError message={errors.serial_number} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="equipment-condition">
                                {__('Condition')}
                            </Label>
                            <Select
                                value={data.condition}
                                onValueChange={(value) =>
                                    setData(
                                        'condition',
                                        value as EquipmentCondition,
                                    )
                                }
                            >
                                <SelectTrigger id="equipment-condition">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {conditions.map((condition) => (
                                        <SelectItem
                                            key={condition}
                                            value={condition}
                                        >
                                            {__(
                                                equipmentConditionLabels[
                                                    condition
                                                ],
                                            )}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.condition} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="equipment-status">
                                {__('Status')}
                            </Label>
                            <Select
                                value={data.status}
                                onValueChange={(value) =>
                                    setData('status', value as EquipmentStatus)
                                }
                            >
                                <SelectTrigger id="equipment-status">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {statuses.map((status) => (
                                        <SelectItem key={status} value={status}>
                                            {__(equipmentStatusLabels[status])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.status} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="equipment-acquired">
                                {__('Acquisition Date')}
                            </Label>
                            <Input
                                id="equipment-acquired"
                                type="date"
                                max={todayString()}
                                value={data.acquisition_date}
                                onChange={(e) =>
                                    setData('acquisition_date', e.target.value)
                                }
                            />
                            <InputError message={errors.acquisition_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="equipment-life">
                                {__('Useful Life (years)')}
                            </Label>
                            <Input
                                id="equipment-life"
                                type="number"
                                min={1}
                                max={100}
                                value={data.useful_life}
                                onChange={(e) =>
                                    setData('useful_life', e.target.value)
                                }
                            />
                            <InputError message={errors.useful_life} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="equipment-cost">
                                {__('Acquisition Cost (Rp)')}
                            </Label>
                            <Input
                                id="equipment-cost"
                                type="number"
                                min={0}
                                step="0.01"
                                value={data.acquisition_cost}
                                onChange={(e) =>
                                    setData('acquisition_cost', e.target.value)
                                }
                            />
                            <InputError message={errors.acquisition_cost} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="equipment-residual">
                                {__('Residual Value (Rp)')}
                            </Label>
                            <Input
                                id="equipment-residual"
                                type="number"
                                min={0}
                                step="0.01"
                                value={data.residual_value}
                                onChange={(e) =>
                                    setData('residual_value', e.target.value)
                                }
                            />
                            <InputError message={errors.residual_value} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="equipment-notes">{__('Notes')}</Label>
                        <Textarea
                            id="equipment-notes"
                            rows={3}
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
                            disabled={
                                processing || data.equipment_model_id === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {__('Save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

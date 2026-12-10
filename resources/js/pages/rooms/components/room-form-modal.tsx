import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import RoomController from '@/actions/App/Http/Controllers/RoomController';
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
import { __ } from '@/lib/i18n';
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import {
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import type { ManagedRoom, RoomFormOptions } from '@/types';
import {
    acquisitionLabels,
    conditionLabels,
    roomStatusLabels,
} from './room-utils';

/** A labelled select over a fixed set of options. */
function OptionSelect<T extends string>({
    id,
    label,
    value,
    options,
    onChange,
    error,
}: {
    id: string;
    label: string;
    value: T;
    options: Record<T, string>;
    onChange: (value: T) => void;
    error?: string;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Select value={value} onValueChange={(v) => onChange(v as T)}>
                <SelectTrigger id={id}>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {(Object.keys(options) as T[]).map((option) => (
                        <SelectItem key={option} value={option}>
                            {__(options[option])}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <InputError message={error} />
        </div>
    );
}

/**
 * Add or edit a room together with the asset record that backs it. Mount with
 * a fresh `key` per open.
 */
export function RoomFormModal({
    open,
    onOpenChange,
    room,
    buildings,
    employees,
    defaultBuildingId,
}: RoomFormOptions & {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    room: ManagedRoom | null;
    /** Pre-selects the building for a new room, e.g. from a building's page. */
    defaultBuildingId?: string;
}) {
    const isEdit = room !== null;
    const asset = room?.asset;
    const { data, setData, post, put, processing, errors } = useForm({
        name: room?.name ?? '',
        code: room?.code ?? '',
        building_id: room?.building_id ?? defaultBuildingId ?? '',
        floor: room?.floor ?? '',
        capacity: String(room?.capacity ?? ''),
        is_public: room?.is_public ?? false,
        responsible_employee_id: room?.responsible_employee_id ?? '',
        asset_name: asset?.name ?? '',
        asset_code: asset?.code ?? '',
        acquisition_type: asset?.acquisition_type ?? 'procurement',
        acquisition_date: asset?.acquisition_date
            ? dateOf(asset.acquisition_date)
            : todayString(),
        acquisition_cost:
            asset?.acquisition_cost != null
                ? String(Number(asset.acquisition_cost))
                : '',
        condition: asset?.condition ?? 'good',
        status: asset?.status ?? 'available',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (room) {
            put(RoomController.update.url(room.id), options);
        } else {
            post(RoomController.store.url(), options);
        }
    }

    const isComplete =
        data.name.trim() !== '' &&
        data.code.trim() !== '' &&
        data.building_id !== '' &&
        data.capacity !== '' &&
        data.asset_name.trim() !== '' &&
        data.asset_code.trim() !== '' &&
        data.acquisition_date !== '';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? __('Edit Room') : __('Add Room')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'A room and the asset record that tracks its acquisition and condition.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <fieldset className="space-y-6">
                        <legend className="mb-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            {__('Room Information')}
                        </legend>

                        <div className="grid gap-6 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="room-name">
                                    {__('Room Name')}
                                </Label>
                                <Input
                                    id="room-name"
                                    value={data.name}
                                    onChange={(e) =>
                                        setData('name', e.target.value)
                                    }
                                    placeholder={__('e.g. Lab 101')}
                                    autoFocus
                                    required
                                />
                                <InputError message={errors.name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="room-code">
                                    {__('Room Code')}
                                </Label>
                                <Input
                                    id="room-code"
                                    value={data.code}
                                    onChange={(e) =>
                                        setData('code', e.target.value)
                                    }
                                    placeholder={__('e.g. R-101')}
                                    className="font-mono"
                                    required
                                />
                                <InputError message={errors.code} />
                            </div>
                        </div>

                        <div className="grid gap-6 sm:grid-cols-[2fr_1fr_1fr]">
                            <div className="grid gap-2">
                                <Label htmlFor="room-building">
                                    {__('Building')}
                                </Label>
                                <Select
                                    value={data.building_id}
                                    onValueChange={(value) =>
                                        setData('building_id', value)
                                    }
                                >
                                    <SelectTrigger id="room-building">
                                        <SelectValue
                                            placeholder={__('Select building')}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {buildings.map((building) => (
                                            <SelectItem
                                                key={building.id}
                                                value={building.id}
                                            >
                                                {building.name}
                                                <span className="ml-1 font-mono text-xs text-muted-foreground">
                                                    {building.code}
                                                </span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.building_id} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="room-floor">
                                    {__('Floor')}
                                </Label>
                                <Input
                                    id="room-floor"
                                    value={data.floor}
                                    onChange={(e) =>
                                        setData('floor', e.target.value)
                                    }
                                    placeholder={__('e.g. 1st')}
                                />
                                <InputError message={errors.floor} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="room-capacity">
                                    {__('Capacity')}
                                </Label>
                                <Input
                                    id="room-capacity"
                                    type="number"
                                    min={1}
                                    inputMode="numeric"
                                    value={data.capacity}
                                    onChange={(e) =>
                                        setData('capacity', e.target.value)
                                    }
                                    required
                                />
                                <InputError message={errors.capacity} />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="room-responsible">
                                {__('Responsible Employee')}
                            </Label>
                            <EmployeeCombobox
                                id="room-responsible"
                                employees={employees}
                                value={data.responsible_employee_id}
                                onChange={(id) =>
                                    setData('responsible_employee_id', id)
                                }
                                placeholder={__('No responsible employee')}
                                clearLabel={__('No responsible employee')}
                            />
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Approves the bookings of this room. Without one, anyone with room approval authority does.',
                                )}
                            </p>
                            <InputError
                                message={errors.responsible_employee_id}
                            />
                        </div>

                        <div className="flex items-center justify-between gap-4 rounded-md border px-3 py-3">
                            <div className="grid gap-1">
                                <Label htmlFor="room-public">
                                    {__('Publicly Available')}
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    {__(
                                        'Public rooms can be booked by anyone through Room Usages.',
                                    )}
                                </p>
                            </div>
                            <Switch
                                id="room-public"
                                checked={data.is_public}
                                onCheckedChange={(checked) =>
                                    setData('is_public', checked)
                                }
                            />
                        </div>
                    </fieldset>

                    <fieldset className="space-y-6 border-t pt-6">
                        <legend className="sr-only">
                            {__('Asset Information')}
                        </legend>
                        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            {__('Asset Information')}
                        </p>

                        <div className="grid gap-6 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="room-asset-name">
                                    {__('Asset Name')}
                                </Label>
                                <Input
                                    id="room-asset-name"
                                    value={data.asset_name}
                                    onChange={(e) =>
                                        setData('asset_name', e.target.value)
                                    }
                                    placeholder={__('e.g. Room Lab 101 Asset')}
                                    required
                                />
                                <InputError message={errors.asset_name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="room-asset-code">
                                    {__('Asset Code')}
                                </Label>
                                <Input
                                    id="room-asset-code"
                                    value={data.asset_code}
                                    onChange={(e) =>
                                        setData('asset_code', e.target.value)
                                    }
                                    placeholder={__('e.g. AST-R-101')}
                                    className="font-mono"
                                    required
                                />
                                <InputError message={errors.asset_code} />
                            </div>
                        </div>

                        <div className="grid gap-6 sm:grid-cols-3">
                            <OptionSelect
                                id="room-acquisition-type"
                                label={__('Acquisition Type')}
                                value={data.acquisition_type}
                                options={acquisitionLabels}
                                onChange={(value) =>
                                    setData('acquisition_type', value)
                                }
                                error={errors.acquisition_type}
                            />
                            <div className="grid gap-2">
                                <Label htmlFor="room-acquisition-date">
                                    {__('Acquisition Date')}
                                </Label>
                                <Input
                                    id="room-acquisition-date"
                                    type="date"
                                    value={data.acquisition_date}
                                    onChange={(e) =>
                                        setData(
                                            'acquisition_date',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError message={errors.acquisition_date} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="room-acquisition-cost">
                                    {__('Cost')}{' '}
                                    <span className="font-normal text-muted-foreground">
                                        ({__('optional')})
                                    </span>
                                </Label>
                                <Input
                                    id="room-acquisition-cost"
                                    type="number"
                                    min={0}
                                    step="any"
                                    inputMode="decimal"
                                    value={data.acquisition_cost}
                                    onChange={(e) =>
                                        setData(
                                            'acquisition_cost',
                                            e.target.value,
                                        )
                                    }
                                />
                                <InputError message={errors.acquisition_cost} />
                            </div>
                        </div>

                        <div className="grid gap-6 sm:grid-cols-2">
                            <OptionSelect
                                id="room-condition"
                                label={__('Condition')}
                                value={data.condition}
                                options={conditionLabels}
                                onChange={(value) =>
                                    setData('condition', value)
                                }
                                error={errors.condition}
                            />
                            <OptionSelect
                                id="room-status"
                                label={__('Status')}
                                value={data.status}
                                options={roomStatusLabels}
                                onChange={(value) => setData('status', value)}
                                error={errors.status}
                            />
                        </div>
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
                            disabled={processing || !isComplete}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Room')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

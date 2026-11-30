import { useForm } from '@inertiajs/react';
import { Check, ChevronsUpDown, Save, Send } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import EquipmentMaintenanceRequestController from '@/actions/App/Http/Controllers/EquipmentMaintenanceRequestController';
import { CertificateFileField } from '@/components/certificate-file-field';
import InputError from '@/components/input-error';
import { SegmentedControl } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { storageUrl } from '@/pages/employees/components/employee-utils';
import type {
    EquipmentMaintenance,
    EquipmentMaintenancePriority,
    MaintenanceEquipmentOption,
} from '@/types';

/** Pick the piece of equipment the problem is with, searching by number, serial or model. */
function EquipmentCombobox({
    id,
    options,
    value,
    onChange,
}: {
    id: string;
    options: MaintenanceEquipmentOption[];
    value: string;
    onChange: (equipmentId: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const selected = options.find((option) => option.id === value);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className="w-full cursor-pointer justify-between font-normal"
                >
                    <span
                        className={cn(
                            'truncate',
                            !selected && 'text-muted-foreground',
                        )}
                    >
                        {selected
                            ? [selected.equipment_number, selected.model]
                                  .filter(Boolean)
                                  .join(' · ')
                            : __('Choose equipment')}
                    </span>
                    <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-(--radix-popover-trigger-width) min-w-80 p-0"
            >
                <Command>
                    <CommandInput
                        placeholder={__('Search number, serial or model...')}
                    />
                    <CommandList>
                        <CommandEmpty>
                            {__('No equipment matches your search.')}
                        </CommandEmpty>
                        <CommandGroup>
                            {options.map((option) => (
                                <CommandItem
                                    key={option.id}
                                    value={`${option.equipment_number} ${option.serial_number ?? ''} ${option.model ?? ''} ${option.id}`}
                                    onSelect={() => {
                                        onChange(option.id);
                                        setOpen(false);
                                    }}
                                    className="cursor-pointer"
                                >
                                    <Check
                                        className={cn(
                                            'size-4 text-primary',
                                            option.id === value
                                                ? 'opacity-100'
                                                : 'opacity-0',
                                        )}
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate">
                                            {option.model ??
                                                option.equipment_number}
                                        </span>
                                        <span className="block truncate font-mono text-xs text-muted-foreground">
                                            {[
                                                option.equipment_number,
                                                option.serial_number,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </span>
                                    </span>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}

/**
 * Report a problem with a piece of equipment, or correct a report nobody has
 * responded to yet. Sent as a multipart form so the photo can be uploaded.
 * Mount with a fresh `key` per open.
 */
export function ReportIssueModal({
    open,
    onOpenChange,
    equipmentOptions,
    maintenanceRequest = null,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    equipmentOptions: MaintenanceEquipmentOption[];
    maintenanceRequest?: EquipmentMaintenance | null;
}) {
    const { data, setData, post, transform, processing, errors } = useForm({
        equipment_id: maintenanceRequest?.equipment_id ?? '',
        problem_description: maintenanceRequest?.problem_description ?? '',
        priority: (maintenanceRequest?.priority ??
            'medium') as EquipmentMaintenancePriority,
        photo: null as File | null,
    });

    const currentPhoto = maintenanceRequest?.photo
        ? storageUrl(maintenanceRequest.photo)
        : null;

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => onOpenChange(false),
        };

        if (maintenanceRequest) {
            // Files cannot be sent with PUT, so the update is a spoofed POST.
            transform((values) => ({ ...values, _method: 'put' }));
            post(
                EquipmentMaintenanceRequestController.update.url(
                    maintenanceRequest.id,
                ),
                options,
            );
        } else {
            post(EquipmentMaintenanceRequestController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {maintenanceRequest
                                ? __('Edit Maintenance Request')
                                : __('Report Issue')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Tell the maintenance team what is wrong with a piece of equipment. You can follow its progress here.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="maintenance-equipment">
                            {__('Equipment')}
                        </Label>
                        <EquipmentCombobox
                            id="maintenance-equipment"
                            options={equipmentOptions}
                            value={data.equipment_id}
                            onChange={(value) => setData('equipment_id', value)}
                        />
                        <InputError message={errors.equipment_id} />
                    </div>

                    <div className="grid gap-2">
                        <Label>{__('Priority')}</Label>
                        <SegmentedControl<EquipmentMaintenancePriority>
                            value={data.priority}
                            onChange={(value) => setData('priority', value)}
                            options={[
                                { value: 'low', label: __('Low') },
                                { value: 'medium', label: __('Medium') },
                                { value: 'high', label: __('High') },
                            ]}
                        />
                        <InputError message={errors.priority} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="maintenance-issue">
                            {__('Issue Description')}
                        </Label>
                        <Textarea
                            id="maintenance-issue"
                            rows={4}
                            value={data.problem_description}
                            onChange={(e) =>
                                setData('problem_description', e.target.value)
                            }
                            placeholder={__(
                                'e.g. The laptop shuts down after a few minutes of use.',
                            )}
                            required
                        />
                        <InputError message={errors.problem_description} />
                    </div>

                    <CertificateFileField
                        id="maintenance-photo"
                        label={__('Photo')}
                        file={data.photo}
                        currentUrl={currentPhoto}
                        onChange={(file) => setData('photo', file)}
                        accept="image/*"
                        hint={__('An image up to 5 MB.')}
                        error={errors.photo}
                    />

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
                                processing ||
                                data.equipment_id === '' ||
                                data.problem_description.trim() === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            {maintenanceRequest ? (
                                <Save className="size-4" />
                            ) : (
                                <Send className="size-4" />
                            )}
                            {maintenanceRequest
                                ? __('Save')
                                : __('Submit Request')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

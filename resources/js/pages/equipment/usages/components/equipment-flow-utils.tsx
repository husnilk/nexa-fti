import { Check, ChevronsUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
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
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Spinner } from '@/components/ui/spinner';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type {
    EquipmentDistributionStatus,
    EquipmentLoanStatus,
    EquipmentOption,
    EquipmentSummary,
} from '@/types';

type Tone = 'waiting' | 'active' | 'done' | 'refused' | 'problem';

const tones: Record<Tone, { badge: string; dot: string }> = {
    waiting: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    active: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    done: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    refused: {
        badge: 'border-destructive/20 bg-destructive/10 text-destructive',
        dot: 'bg-destructive',
    },
    problem: {
        badge: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-400',
        dot: 'bg-orange-500',
    },
};

/** A status in the outlined, dotted badge the employee pages use. */
function ToneBadge({ tone, label }: { tone: Tone; label: string }) {
    const style = tones[tone];

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {label}
        </Badge>
    );
}

/** Untranslated labels; pass them through `__()` when rendering. */
export const loanStatusLabels: Record<EquipmentLoanStatus, string> = {
    requested: 'Requested',
    approved: 'On Loan',
    borrowed: 'On Loan',
    rejected: 'Rejected',
    returned: 'Returned',
};

const loanTones: Record<EquipmentLoanStatus, Tone> = {
    requested: 'waiting',
    approved: 'active',
    borrowed: 'active',
    rejected: 'refused',
    returned: 'done',
};

/** A loan's status; a loan out past its due date reads as overdue. */
export function LoanStatusBadge({
    status,
    overdue = false,
}: {
    status: EquipmentLoanStatus;
    overdue?: boolean;
}) {
    if (overdue) {
        return <ToneBadge tone="problem" label={__('Overdue')} />;
    }

    return (
        <ToneBadge
            tone={loanTones[status] ?? 'waiting'}
            label={__(loanStatusLabels[status] ?? status)}
        />
    );
}

/** Untranslated labels; pass them through `__()` when rendering. */
export const distributionStatusLabels: Record<
    EquipmentDistributionStatus,
    string
> = {
    pending: 'Pending',
    accepted: 'Accepted',
    rejected: 'Rejected',
    returned: 'Returned',
    lost: 'Lost',
    damaged: 'Damaged',
};

const distributionTones: Record<EquipmentDistributionStatus, Tone> = {
    pending: 'waiting',
    accepted: 'active',
    rejected: 'refused',
    returned: 'done',
    lost: 'problem',
    damaged: 'problem',
};

export function DistributionStatusBadge({
    status,
}: {
    status: EquipmentDistributionStatus;
}) {
    return (
        <ToneBadge
            tone={distributionTones[status] ?? 'waiting'}
            label={__(distributionStatusLabels[status] ?? status)}
        />
    );
}

/** "Epson EB-X51" for a piece of equipment, or its number when it has no model. */
export function equipmentTitle(equipment?: EquipmentSummary | null): string {
    if (!equipment) {
        return '—';
    }

    const model = [
        equipment.equipment_model?.brand,
        equipment.equipment_model?.model_name,
    ]
        .filter(Boolean)
        .join(' ');

    return model || equipment.equipment_number;
}

/**
 * The `YYYY-MM-DDTHH:MM` of a stored datetime, for a datetime-local input.
 * Read from the string itself so the time that was typed is the time shown.
 */
export function wallClock(value?: string | null): string {
    const match = value?.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);

    return match ? `${match[1]}T${match[2]}` : '';
}

/** "1 Dec 2026, 09:00" for a planned date, as it was typed. */
export function formatPlannedDateTime(value?: string | null): string {
    const clock = wallClock(value);

    if (!clock) {
        return '—';
    }

    return new Intl.DateTimeFormat(intlLocale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(clock));
}

/** "1 Dec 2026, 09:00" for a moment the system recorded, in local time. */
export function formatRecordedDateTime(value?: string | null): string {
    if (!value) {
        return '—';
    }

    return new Intl.DateTimeFormat(intlLocale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

/** Pick one piece of equipment, searchable by number, serial and model. */
export function EquipmentCombobox({
    id,
    equipment,
    value,
    onChange,
}: {
    id?: string;
    equipment: EquipmentOption[];
    value: string;
    onChange: (equipmentId: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const selected = equipment.find((option) => option.id === value);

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
                            ? [selected.model, selected.equipment_number]
                                  .filter(Boolean)
                                  .join(' · ')
                            : __('Select equipment')}
                    </span>
                    <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-(--radix-popover-trigger-width) min-w-72 p-0"
            >
                <Command>
                    <CommandInput
                        placeholder={__('Search model, number or serial...')}
                    />
                    <CommandList>
                        <CommandEmpty>
                            {__('No available equipment matches your search.')}
                        </CommandEmpty>
                        <CommandGroup>
                            {equipment.map((option) => (
                                <CommandItem
                                    key={option.id}
                                    value={`${option.model} ${option.equipment_number} ${option.serial_number ?? ''} ${option.id}`}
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
                                            {option.model ||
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

/** Confirm a step that is not a deletion, e.g. accepting or returning equipment. */
export function ConfirmActionDialog({
    open,
    title,
    description,
    confirmLabel,
    icon,
    processing = false,
    onCancel,
    onConfirm,
}: {
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    icon?: ReactNode;
    processing?: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancel}
                        className="cursor-pointer"
                    >
                        {__('Cancel')}
                    </Button>
                    <Button
                        type="button"
                        disabled={processing}
                        onClick={onConfirm}
                        className="cursor-pointer gap-2"
                    >
                        {processing ? <Spinner /> : icon}
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

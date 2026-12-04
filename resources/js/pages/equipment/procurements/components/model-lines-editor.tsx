import { Check, ChevronsUpDown, PackagePlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { formatRupiah } from '@/pages/research/components/academic-utils';
import type { ProcurementModelOption } from '@/types';

/** One line of an equipment procurement as the form edits it. */
export type ModelLine = {
    equipment_model_id: string;
    quantity: number | '';
    estimated_unit_price: number | '';
    specification: string;
};

/** An empty line to start the editor with or to append. */
export function blankLine(): ModelLine {
    return {
        equipment_model_id: '',
        quantity: 1,
        estimated_unit_price: '',
        specification: '',
    };
}

/** The estimated cost of every line together. */
export function linesTotal(lines: ModelLine[]): number {
    return lines.reduce(
        (total, line) =>
            total +
            (Number(line.quantity) || 0) *
                (Number(line.estimated_unit_price) || 0),
        0,
    );
}

/** Pick one equipment model; models already on other lines are left out. */
function ModelCombobox({
    id,
    models,
    value,
    onChange,
}: {
    id: string;
    models: ProcurementModelOption[];
    value: string;
    onChange: (modelId: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const selected = models.find((model) => model.id === value);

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
                            ? selected.name
                            : __('Select an equipment model')}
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
                        placeholder={__('Search brand, model or category...')}
                    />
                    <CommandList>
                        <CommandEmpty>
                            {__('No equipment model matches your search.')}
                        </CommandEmpty>
                        <CommandGroup>
                            {models.map((model) => (
                                <CommandItem
                                    key={model.id}
                                    value={`${model.name} ${model.category ?? ''} ${model.id}`}
                                    onSelect={() => {
                                        onChange(model.id);
                                        setOpen(false);
                                    }}
                                    className="cursor-pointer"
                                >
                                    <Check
                                        className={cn(
                                            'size-4 text-primary',
                                            model.id === value
                                                ? 'opacity-100'
                                                : 'opacity-0',
                                        )}
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate">
                                            {model.name}
                                        </span>
                                        {model.category && (
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {model.category}
                                            </span>
                                        )}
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
 * Edit the lines of an equipment procurement: a model, how many, what one is
 * expected to cost and any specification it must meet.
 */
export function ModelLinesEditor({
    models,
    lines,
    onChange,
    errors,
}: {
    models: ProcurementModelOption[];
    lines: ModelLine[];
    onChange: (lines: ModelLine[]) => void;
    errors: Partial<Record<string, string>>;
}) {
    function update(index: number, changes: Partial<ModelLine>): void {
        onChange(
            lines.map((line, position) =>
                position === index ? { ...line, ...changes } : line,
            ),
        );
    }

    function numberOrBlank(value: string): number | '' {
        return value === '' ? '' : Number(value);
    }

    return (
        <div className="space-y-3">
            <ol className="space-y-3">
                {lines.map((line, index) => {
                    const taken = new Set(
                        lines
                            .filter((_, position) => position !== index)
                            .map((other) => other.equipment_model_id),
                    );

                    return (
                        <li
                            key={index}
                            className="space-y-3 rounded-lg border bg-muted/20 p-3"
                        >
                            <div className="flex items-start gap-3">
                                <span className="mt-2 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11px] font-semibold text-primary">
                                    {index + 1}
                                </span>
                                <div className="grid min-w-0 flex-1 gap-1">
                                    <ModelCombobox
                                        id={`line-model-${index}`}
                                        models={models.filter(
                                            (option) => !taken.has(option.id),
                                        )}
                                        value={line.equipment_model_id}
                                        onChange={(modelId) =>
                                            update(index, {
                                                equipment_model_id: modelId,
                                            })
                                        }
                                    />
                                    <InputError
                                        message={
                                            errors[
                                                `items.${index}.equipment_model_id`
                                            ]
                                        }
                                    />
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() =>
                                        onChange(
                                            lines.filter(
                                                (_, position) =>
                                                    position !== index,
                                            ),
                                        )
                                    }
                                    disabled={lines.length === 1}
                                    aria-label={__('Remove line')}
                                    className="size-9 shrink-0 cursor-pointer text-muted-foreground hover:text-destructive"
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            </div>
                            <div className="grid gap-3 pr-12 pl-8 sm:grid-cols-[7rem_1fr]">
                                <div className="grid gap-1">
                                    <Input
                                        type="number"
                                        min={1}
                                        aria-label={__('Quantity')}
                                        placeholder={__('Qty')}
                                        value={line.quantity}
                                        onChange={(e) =>
                                            update(index, {
                                                quantity: numberOrBlank(
                                                    e.target.value,
                                                ),
                                            })
                                        }
                                        className="tabular-nums"
                                        required
                                    />
                                    <InputError
                                        message={
                                            errors[`items.${index}.quantity`]
                                        }
                                    />
                                </div>
                                <div className="grid gap-1">
                                    <div className="relative">
                                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-muted-foreground">
                                            Rp
                                        </span>
                                        <Input
                                            type="number"
                                            min={0}
                                            step="any"
                                            aria-label={__('Est. Unit Price')}
                                            placeholder={__('Est. Unit Price')}
                                            value={line.estimated_unit_price}
                                            onChange={(e) =>
                                                update(index, {
                                                    estimated_unit_price:
                                                        numberOrBlank(
                                                            e.target.value,
                                                        ),
                                                })
                                            }
                                            className="pl-9 tabular-nums"
                                        />
                                    </div>
                                    <InputError
                                        message={
                                            errors[
                                                `items.${index}.estimated_unit_price`
                                            ]
                                        }
                                    />
                                </div>
                            </div>
                            <div className="grid gap-1 pr-12 pl-8">
                                <Input
                                    aria-label={__('Specification')}
                                    value={line.specification}
                                    maxLength={2000}
                                    onChange={(e) =>
                                        update(index, {
                                            specification: e.target.value,
                                        })
                                    }
                                    placeholder={__(
                                        'Specification or notes (optional)',
                                    )}
                                />
                                <InputError
                                    message={
                                        errors[`items.${index}.specification`]
                                    }
                                />
                            </div>
                        </li>
                    );
                })}
            </ol>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onChange([...lines, blankLine()])}
                    disabled={lines.length >= models.length}
                    className="cursor-pointer gap-1.5"
                >
                    <PackagePlus className="size-3.5" />
                    {__('Add Item')}
                </Button>
                <p className="text-sm text-muted-foreground">
                    {__('Estimated total')}:{' '}
                    <span className="font-semibold text-foreground tabular-nums">
                        {formatRupiah(linesTotal(lines))}
                    </span>
                </p>
            </div>
            <InputError message={errors.items} />
        </div>
    );
}

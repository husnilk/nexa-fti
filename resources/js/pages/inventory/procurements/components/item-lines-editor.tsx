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
import type { InventoryItemOption } from '@/types';
import { formatQuantity } from './workflow-utils';

/** One line of a procurement or request as the form edits it. */
export type ItemLine = {
    item_id: string;
    quantity: number | '';
    specification?: string;
};

/** An empty line to start the editor with or to append. */
export function blankLine(withSpecification = false): ItemLine {
    return withSpecification
        ? { item_id: '', quantity: 1, specification: '' }
        : { item_id: '', quantity: 1 };
}

/** Pick one item; items already on other lines are left out. */
function ItemCombobox({
    id,
    items,
    value,
    onChange,
}: {
    id: string;
    items: InventoryItemOption[];
    value: string;
    onChange: (itemId: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const selected = items.find((item) => item.id === value);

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
                            ? `${selected.name} · ${selected.code}`
                            : __('Select an item')}
                    </span>
                    <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-(--radix-popover-trigger-width) min-w-80 p-0"
            >
                <Command>
                    <CommandInput placeholder={__('Search name or code...')} />
                    <CommandList>
                        <CommandEmpty>
                            {__('No item matches your search.')}
                        </CommandEmpty>
                        <CommandGroup>
                            {items.map((item) => (
                                <CommandItem
                                    key={item.id}
                                    value={`${item.name} ${item.code} ${item.id}`}
                                    onSelect={() => {
                                        onChange(item.id);
                                        setOpen(false);
                                    }}
                                    className="cursor-pointer"
                                >
                                    <Check
                                        className={cn(
                                            'size-4 text-primary',
                                            item.id === value
                                                ? 'opacity-100'
                                                : 'opacity-0',
                                        )}
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate">
                                            {item.name}
                                        </span>
                                        <span className="block truncate font-mono text-xs text-muted-foreground">
                                            {item.code}
                                        </span>
                                    </span>
                                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                        {__(':count :unit in stock', {
                                            count: formatQuantity(item.stock),
                                            unit: item.unit,
                                        })}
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
 * Edit the item lines of a procurement or request: an item, a quantity and,
 * for requests, a specification per line.
 */
export function ItemLinesEditor({
    items,
    lines,
    onChange,
    errors,
    withSpecification = false,
    warnAboveStock = false,
}: {
    items: InventoryItemOption[];
    lines: ItemLine[];
    onChange: (lines: ItemLine[]) => void;
    errors: Partial<Record<string, string>>;
    withSpecification?: boolean;
    /** Flag quantities larger than the stock on hand, for stock requests. */
    warnAboveStock?: boolean;
}) {
    const byId = new Map(items.map((item) => [item.id, item]));

    function update(index: number, changes: Partial<ItemLine>): void {
        onChange(
            lines.map((line, position) =>
                position === index ? { ...line, ...changes } : line,
            ),
        );
    }

    return (
        <div className="space-y-3">
            <ol className="space-y-3">
                {lines.map((line, index) => {
                    const item = byId.get(line.item_id);
                    const taken = new Set(
                        lines
                            .filter((_, position) => position !== index)
                            .map((other) => other.item_id),
                    );
                    const quantity = Number(line.quantity) || 0;
                    const aboveStock =
                        warnAboveStock &&
                        item !== undefined &&
                        quantity > item.stock;

                    return (
                        <li
                            key={index}
                            className="space-y-3 rounded-lg border bg-muted/20 p-3"
                        >
                            <div className="flex items-start gap-3">
                                <span className="mt-2 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11px] font-semibold text-primary">
                                    {index + 1}
                                </span>
                                <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[1fr_9rem]">
                                    <div className="grid gap-1">
                                        <ItemCombobox
                                            id={`line-item-${index}`}
                                            items={items.filter(
                                                (option) =>
                                                    !taken.has(option.id),
                                            )}
                                            value={line.item_id}
                                            onChange={(itemId) =>
                                                update(index, {
                                                    item_id: itemId,
                                                })
                                            }
                                        />
                                        <InputError
                                            message={
                                                errors[`items.${index}.item_id`]
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-1">
                                        <div className="relative">
                                            <Input
                                                type="number"
                                                min={1}
                                                aria-label={__('Quantity')}
                                                value={line.quantity}
                                                onChange={(e) =>
                                                    update(index, {
                                                        quantity:
                                                            e.target.value ===
                                                            ''
                                                                ? ''
                                                                : Number(
                                                                      e.target
                                                                          .value,
                                                                  ),
                                                    })
                                                }
                                                className="pr-14 tabular-nums"
                                                required
                                            />
                                            {item && (
                                                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                                                    {item.unit}
                                                </span>
                                            )}
                                        </div>
                                        <InputError
                                            message={
                                                errors[
                                                    `items.${index}.quantity`
                                                ]
                                            }
                                        />
                                    </div>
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
                            {withSpecification && (
                                <div className="grid gap-1 pr-12 pl-8">
                                    <Input
                                        aria-label={__('Specification')}
                                        value={line.specification ?? ''}
                                        maxLength={500}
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
                                            errors[
                                                `items.${index}.specification`
                                            ]
                                        }
                                    />
                                </div>
                            )}
                            {aboveStock && (
                                <p className="pl-8 text-xs text-amber-600 dark:text-amber-400">
                                    {__(
                                        'Only :count :unit in stock; the rest may take longer to fulfil.',
                                        {
                                            count: formatQuantity(item.stock),
                                            unit: item.unit,
                                        },
                                    )}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ol>
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                    onChange([...lines, blankLine(withSpecification)])
                }
                disabled={lines.length >= items.length}
                className="cursor-pointer gap-1.5"
            >
                <PackagePlus className="size-3.5" />
                {__('Add Item')}
            </Button>
            <InputError message={errors.items} />
        </div>
    );
}

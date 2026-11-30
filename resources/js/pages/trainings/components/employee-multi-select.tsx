import { Check, ChevronsUpDown, X } from 'lucide-react';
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
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';

type EmployeeOption = { id: string; name: string; emp_number: string };

/**
 * Pick several employees from a searchable list; the picked ones show as
 * removable chips below the trigger.
 */
export function EmployeeMultiSelect({
    id,
    employees,
    value,
    onChange,
}: {
    id?: string;
    employees: EmployeeOption[];
    value: string[];
    onChange: (employeeIds: string[]) => void;
}) {
    const [open, setOpen] = useState(false);
    const selected = employees.filter((employee) =>
        value.includes(employee.id),
    );

    function toggle(employeeId: string): void {
        onChange(
            value.includes(employeeId)
                ? value.filter((selectedId) => selectedId !== employeeId)
                : [...value, employeeId],
        );
    }

    return (
        <div className="grid gap-2">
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
                                selected.length === 0 &&
                                    'text-muted-foreground',
                            )}
                        >
                            {selected.length === 0
                                ? __('Select participants')
                                : __(':count participants selected', {
                                      count: selected.length,
                                  })}
                        </span>
                        <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    className="w-(--radix-popover-trigger-width) p-0"
                    align="start"
                >
                    <Command>
                        <CommandInput placeholder={__('Search employees...')} />
                        <CommandList>
                            <CommandEmpty>
                                {__('No employee found.')}
                            </CommandEmpty>
                            <CommandGroup>
                                {employees.map((employee) => {
                                    const isSelected = value.includes(
                                        employee.id,
                                    );

                                    return (
                                        <CommandItem
                                            key={employee.id}
                                            value={`${employee.name} ${employee.emp_number}`}
                                            onSelect={() => toggle(employee.id)}
                                            className="cursor-pointer"
                                        >
                                            <span
                                                className={cn(
                                                    'flex size-4 items-center justify-center rounded-sm border',
                                                    isSelected
                                                        ? 'border-primary bg-primary text-primary-foreground'
                                                        : 'border-muted-foreground/40',
                                                )}
                                            >
                                                {isSelected && (
                                                    <Check className="size-3" />
                                                )}
                                            </span>
                                            <span className="min-w-0 flex-1 truncate">
                                                {employee.name}
                                            </span>
                                            <span className="font-mono text-xs text-muted-foreground">
                                                {employee.emp_number}
                                            </span>
                                        </CommandItem>
                                    );
                                })}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>

            {selected.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {selected.map((employee) => (
                        <Badge
                            key={employee.id}
                            variant="secondary"
                            className="gap-1 pr-1 font-normal"
                        >
                            {employee.name}
                            <button
                                type="button"
                                onClick={() => toggle(employee.id)}
                                aria-label={__('Remove :name', {
                                    name: employee.name,
                                })}
                                className="rounded-sm p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                            >
                                <X className="size-3" />
                            </button>
                        </Badge>
                    ))}
                </div>
            )}
        </div>
    );
}

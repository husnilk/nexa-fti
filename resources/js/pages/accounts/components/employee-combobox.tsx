import { Check, ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';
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
import type { AccountEmployee } from '@/types/account';

/**
 * Searchable employee picker; matches on name, employee number and organization.
 * With `clearLabel` it also offers an entry that clears the choice.
 *
 * The popover is modal so its list can be scrolled and clicked inside a
 * dialog, whose scroll lock otherwise blocks it.
 */
export function EmployeeCombobox({
    id,
    employees,
    value,
    onChange,
    placeholder,
    clearLabel,
}: {
    id?: string;
    employees: AccountEmployee[];
    value: string;
    onChange: (employeeId: string) => void;
    placeholder?: string;
    clearLabel?: string;
}) {
    const [open, setOpen] = useState(false);
    const selected = employees.find((employee) => employee.id === value);

    return (
        <Popover open={open} onOpenChange={setOpen} modal>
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
                            ? `${selected.name} · ${selected.emp_number}`
                            : (placeholder ?? __('Select Employee'))}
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
                        placeholder={__('Search name or employee number...')}
                    />
                    <CommandList>
                        <CommandEmpty>
                            {__('No employees match your search.')}
                        </CommandEmpty>
                        <CommandGroup>
                            {clearLabel && (
                                <CommandItem
                                    value={clearLabel}
                                    onSelect={() => {
                                        onChange('');
                                        setOpen(false);
                                    }}
                                    className="cursor-pointer text-muted-foreground"
                                >
                                    <Check
                                        className={cn(
                                            'size-4 text-primary',
                                            value === ''
                                                ? 'opacity-100'
                                                : 'opacity-0',
                                        )}
                                    />
                                    {clearLabel}
                                </CommandItem>
                            )}
                            {employees.map((employee) => (
                                <CommandItem
                                    key={employee.id}
                                    value={`${employee.name} ${employee.emp_number} ${employee.organization?.name ?? ''} ${employee.id}`}
                                    onSelect={() => {
                                        onChange(employee.id);
                                        setOpen(false);
                                    }}
                                    className="cursor-pointer"
                                >
                                    <Check
                                        className={cn(
                                            'size-4 text-primary',
                                            employee.id === value
                                                ? 'opacity-100'
                                                : 'opacity-0',
                                        )}
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate">
                                            {employee.name}
                                        </span>
                                        <span className="block truncate text-xs text-muted-foreground">
                                            {[
                                                employee.emp_number,
                                                employee.organization?.name,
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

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
import type { TransferableEmployee } from '@/types/employee-transfer';

type Props = {
    id?: string;
    employees: TransferableEmployee[];
    value: string;
    onChange: (employeeId: string) => void;
    invalid?: boolean;
};

/**
 * Searchable employee picker (shadcn combobox). Matches on name, employee
 * number and organization.
 */
export function EmployeeCombobox({
    id,
    employees,
    value,
    onChange,
    invalid = false,
}: Props) {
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
                    aria-invalid={invalid}
                    className="w-full cursor-pointer justify-between font-normal"
                >
                    {selected ? (
                        <span className="truncate">
                            {selected.name}
                            <span className="ml-2 text-muted-foreground">
                                {selected.emp_number}
                            </span>
                        </span>
                    ) : (
                        <span className="text-muted-foreground">
                            {__('Select an employee')}
                        </span>
                    )}
                    <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-(--radix-popover-trigger-width) p-0"
            >
                <Command>
                    <CommandInput
                        placeholder={__(
                            'Search name, number or organization...',
                        )}
                    />
                    <CommandList>
                        <CommandEmpty>
                            {__('No employees match your search.')}
                        </CommandEmpty>
                        <CommandGroup>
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

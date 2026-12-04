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
import type { AcademicPerson } from '@/types';

/** The searchable list both pickers open; matches on name and employee number. */
function PersonList({
    people,
    isSelected,
    onSelect,
}: {
    people: AcademicPerson[];
    isSelected: (id: string) => boolean;
    onSelect: (id: string) => void;
}) {
    return (
        <Command>
            <CommandInput
                placeholder={__('Search name or employee number...')}
            />
            <CommandList>
                <CommandEmpty>{__('No one matches your search.')}</CommandEmpty>
                <CommandGroup>
                    {people.map((person) => (
                        <CommandItem
                            key={person.id}
                            value={`${person.name} ${person.emp_number ?? ''} ${person.id}`}
                            onSelect={() => onSelect(person.id)}
                            className="cursor-pointer"
                        >
                            <Check
                                className={cn(
                                    'size-4 text-primary',
                                    isSelected(person.id)
                                        ? 'opacity-100'
                                        : 'opacity-0',
                                )}
                            />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate">
                                    {person.name}
                                </span>
                                {person.emp_number && (
                                    <span className="block truncate font-mono text-xs text-muted-foreground">
                                        {person.emp_number}
                                    </span>
                                )}
                            </span>
                        </CommandItem>
                    ))}
                </CommandGroup>
            </CommandList>
        </Command>
    );
}

/** Pick one person, e.g. a new member or author. */
export function PersonCombobox({
    id,
    people,
    value,
    onChange,
}: {
    id?: string;
    people: AcademicPerson[];
    value: string;
    onChange: (personId: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const selected = people.find((person) => person.id === value);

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
                            ? [selected.name, selected.emp_number]
                                  .filter(Boolean)
                                  .join(' · ')
                            : __('Select a person')}
                    </span>
                    <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-(--radix-popover-trigger-width) min-w-72 p-0"
            >
                <PersonList
                    people={people}
                    isSelected={(personId) => personId === value}
                    onSelect={(personId) => {
                        onChange(personId);
                        setOpen(false);
                    }}
                />
            </PopoverContent>
        </Popover>
    );
}

/** Pick several people, shown as removable chips in the order they were added. */
export function PersonMultiSelect({
    id,
    people,
    value,
    onChange,
}: {
    id?: string;
    people: AcademicPerson[];
    value: string[];
    onChange: (personIds: string[]) => void;
}) {
    const [open, setOpen] = useState(false);
    const byId = new Map(people.map((person) => [person.id, person]));

    function toggle(personId: string): void {
        onChange(
            value.includes(personId)
                ? value.filter((selected) => selected !== personId)
                : [...value, personId],
        );
    }

    return (
        <div className="space-y-2">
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
                        <span className="truncate text-muted-foreground">
                            {value.length === 0
                                ? __('Select people')
                                : __(':count selected', {
                                      count: value.length,
                                  })}
                        </span>
                        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    align="start"
                    className="w-(--radix-popover-trigger-width) min-w-72 p-0"
                >
                    <PersonList
                        people={people}
                        isSelected={(personId) => value.includes(personId)}
                        onSelect={toggle}
                    />
                </PopoverContent>
            </Popover>
            {value.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {value.map((personId) => (
                        <Badge
                            key={personId}
                            variant="secondary"
                            className="gap-1 pr-1 font-normal"
                        >
                            {byId.get(personId)?.name ?? __('Unknown')}
                            <button
                                type="button"
                                onClick={() => toggle(personId)}
                                aria-label={__('Remove')}
                                className="cursor-pointer rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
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

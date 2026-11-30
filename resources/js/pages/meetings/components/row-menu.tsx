import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { __ } from '@/lib/i18n';

export type RowMenuAction = {
    label: string;
    icon: ReactNode;
    onSelect: () => void;
};

/**
 * The "…" menu on a record row: any quick actions, then Edit and Delete.
 */
export function RowMenu({
    actions = [],
    onEdit,
    onDelete,
    deleteLabel,
}: {
    actions?: RowMenuAction[];
    onEdit: () => void;
    onDelete: () => void;
    deleteLabel?: string;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={__('Actions')}
                    className="size-8 shrink-0 cursor-pointer text-muted-foreground"
                >
                    <MoreHorizontal className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
                {actions.map((action) => (
                    <DropdownMenuItem
                        key={action.label}
                        onSelect={action.onSelect}
                        className="cursor-pointer"
                    >
                        {action.icon}
                        {action.label}
                    </DropdownMenuItem>
                ))}
                {actions.length > 0 && <DropdownMenuSeparator />}
                <DropdownMenuItem onSelect={onEdit} className="cursor-pointer">
                    <Pencil className="size-4" />
                    {__('Edit')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onSelect={onDelete}
                    className="cursor-pointer text-destructive focus:text-destructive"
                >
                    <Trash2 className="size-4" />
                    {deleteLabel ?? __('Delete')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/** The small "Add" button in a section card's header. */
export function AddButton({
    label,
    icon,
    onClick,
}: {
    label: string;
    icon: ReactNode;
    onClick: () => void;
}) {
    return (
        <Button
            variant="outline"
            size="sm"
            onClick={onClick}
            className="cursor-pointer gap-1.5"
        >
            {icon}
            {label}
        </Button>
    );
}

/** The centred note a section shows when it has nothing to list. */
export function SectionEmptyNote({ children }: { children: ReactNode }) {
    return (
        <p className="px-6 py-8 text-center text-sm text-muted-foreground">
            {children}
        </p>
    );
}

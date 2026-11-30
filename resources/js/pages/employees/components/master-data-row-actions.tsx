import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { __ } from '@/lib/i18n';

/**
 * The "..." row menu on the HR master data tables, styled like the Accounts table.
 * Delete is disabled with a reason when the record is still in use.
 */
export function MasterDataRowActions({
    onEdit,
    onDelete,
    deleteBlockedReason,
}: {
    onEdit: () => void;
    onDelete: () => void;
    deleteBlockedReason?: string | null;
}) {
    return (
        <div className="flex items-center justify-end gap-1">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={__('Actions')}
                        className="size-8 cursor-pointer text-muted-foreground"
                    >
                        <MoreHorizontal className="size-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem
                        onSelect={onEdit}
                        className="cursor-pointer"
                    >
                        <Pencil className="size-4" />
                        {__('Edit')}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        onSelect={onDelete}
                        disabled={!!deleteBlockedReason}
                        className="cursor-pointer text-destructive focus:text-destructive"
                    >
                        <Trash2 className="size-4" />
                        <span className="flex flex-col">
                            {__('Delete')}
                            {deleteBlockedReason && (
                                <span className="text-xs text-muted-foreground">
                                    {deleteBlockedReason}
                                </span>
                            )}
                        </span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}

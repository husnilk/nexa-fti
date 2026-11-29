import type { LucideIcon } from 'lucide-react';
import { Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type Column<T> = {
    key: string;
    header: string;
    className?: string;
    cell: (row: T) => ReactNode;
};

type ConfigTableProps<T> = {
    columns: Column<T>[];
    rows: T[];
    rowKey: (row: T) => string | number;
    actions?: (row: T) => ReactNode;
    empty: {
        icon: LucideIcon;
        title: string;
        description: string;
        action?: ReactNode;
    };
};

/**
 * Bordered card table used by every HR master-data page.
 */
export function ConfigTable<T>({
    columns,
    rows,
    rowKey,
    actions,
    empty,
}: ConfigTableProps<T>) {
    if (rows.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
                <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted">
                    <empty.icon className="size-6 text-muted-foreground" />
                </div>
                <h3 className="text-base font-semibold">{empty.title}</h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    {empty.description}
                </p>
                {empty.action && <div className="mt-6">{empty.action}</div>}
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-xl border bg-card">
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b bg-muted/50">
                            {columns.map((column) => (
                                <th
                                    key={column.key}
                                    scope="col"
                                    className={cn(
                                        'h-11 px-4 text-left align-middle text-xs font-medium tracking-wide whitespace-nowrap text-muted-foreground uppercase',
                                        column.className,
                                    )}
                                >
                                    {column.header}
                                </th>
                            ))}
                            {actions && (
                                <th scope="col" className="h-11 w-24 px-4">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {rows.map((row) => (
                            <tr
                                key={rowKey(row)}
                                className="transition-colors hover:bg-muted/30"
                            >
                                {columns.map((column) => (
                                    <td
                                        key={column.key}
                                        className={cn(
                                            'px-4 py-3 align-middle',
                                            column.className,
                                        )}
                                    >
                                        {column.cell(row)}
                                    </td>
                                ))}
                                {actions && (
                                    <td className="px-4 py-2 text-right align-middle">
                                        {actions(row)}
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
                {__(':count records', { count: rows.length })}
            </div>
        </div>
    );
}

type RowActionsProps = {
    onEdit?: () => void;
    onDelete?: () => void;
    /** When set, delete is disabled and this text explains why. */
    deleteBlockedReason?: string | null;
};

export function RowActions({
    onEdit,
    onDelete,
    deleteBlockedReason,
}: RowActionsProps) {
    return (
        <div className="flex justify-end gap-1">
            {onEdit && (
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={onEdit}
                            aria-label={__('Edit')}
                        >
                            <Pencil />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>{__('Edit')}</TooltipContent>
                </Tooltip>
            )}
            {onDelete && (
                <Tooltip>
                    <TooltipTrigger asChild>
                        {/* span keeps the tooltip working on a disabled button */}
                        <span tabIndex={deleteBlockedReason ? 0 : -1}>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                onClick={onDelete}
                                disabled={Boolean(deleteBlockedReason)}
                                aria-label={__('Delete')}
                            >
                                <Trash2 />
                            </Button>
                        </span>
                    </TooltipTrigger>
                    <TooltipContent>
                        {deleteBlockedReason ?? __('Delete')}
                    </TooltipContent>
                </Tooltip>
            )}
        </div>
    );
}

export function MutedDash() {
    return <span className="text-muted-foreground">—</span>;
}

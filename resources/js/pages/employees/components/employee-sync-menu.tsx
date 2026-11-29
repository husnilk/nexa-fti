import { router } from '@inertiajs/react';
import { ChevronDown, LoaderCircle, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import EmployeeSyncController from '@/actions/App/Http/Controllers/Hr/EmployeeSyncController';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { __ } from '@/lib/i18n';
import type { SyncAccount } from '@/types/account';

/**
 * The synchronize button of the employee page: lists the accounts linked to
 * the employee and synchronizes the employee's data from the chosen one.
 */
export function EmployeeSyncMenu({
    employeeId,
    accounts,
}: {
    employeeId: string;
    accounts: SyncAccount[];
}) {
    const [syncing, setSyncing] = useState<string | null>(null);

    function sync(account: SyncAccount): void {
        router.post(
            EmployeeSyncController.store.url({
                employee: employeeId,
                account: account.id,
            }),
            {},
            {
                preserveScroll: true,
                onStart: () => setSyncing(account.id),
                onFinish: () => setSyncing(null),
            },
        );
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="outline"
                    className="cursor-pointer gap-2"
                    disabled={syncing !== null}
                >
                    {syncing !== null ? (
                        <LoaderCircle className="size-4 animate-spin" />
                    ) : (
                        <RefreshCw className="size-4" />
                    )}
                    {syncing !== null
                        ? __('Synchronizing…')
                        : __('Synchronize')}
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                    {__('Synchronize data from')}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {accounts.length === 0 ? (
                    <DropdownMenuItem disabled>
                        {__('No accounts linked to this employee.')}
                    </DropdownMenuItem>
                ) : (
                    accounts.map((account) => (
                        <DropdownMenuItem
                            key={account.id}
                            disabled={!account.syncable}
                            onSelect={() => sync(account)}
                            className="cursor-pointer gap-2"
                        >
                            {account.logo_url ? (
                                <img
                                    src={account.logo_url}
                                    alt=""
                                    className="size-5 rounded-sm object-contain"
                                />
                            ) : (
                                <RefreshCw className="size-4" />
                            )}
                            <span className="flex-1 truncate">
                                {account.name}
                            </span>
                            {!account.syncable && (
                                <span className="text-xs text-muted-foreground">
                                    {__('Not supported')}
                                </span>
                            )}
                        </DropdownMenuItem>
                    ))
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

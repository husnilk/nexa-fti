import {
    Combobox,
    ComboboxButton,
    ComboboxInput,
    ComboboxOption,
    ComboboxOptions,
} from '@headlessui/react';
import { router, usePage } from '@inertiajs/react';
import { Check, ChevronsUpDown, Repeat } from 'lucide-react';
import { useState } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { __ } from '@/lib/i18n';
import { loginAs } from '@/routes';
import type { Auth } from '@/types';

export type QuickSwitchUser = {
    id: string;
    name: string;
    email: string;
    is_active: boolean;
};

type PageProps = {
    auth: Auth;
    quickSwitchUsers?: QuickSwitchUser[] | null;
};

/**
 * Development-only picker in the sidebar that signs in as another user
 * straight away. Renders nothing outside local debug mode, where the server
 * does not share the user list.
 */
export default function QuickSwitchUser() {
    const { auth, quickSwitchUsers } = usePage<PageProps>().props;
    const [query, setQuery] = useState('');
    const [processing, setProcessing] = useState(false);

    if (!quickSwitchUsers) {
        return null;
    }

    const currentUser =
        quickSwitchUsers.find((user) => user.id === auth.user.id) ?? null;
    const normalizedQuery = query.trim().toLowerCase();
    const filteredUsers =
        normalizedQuery === ''
            ? quickSwitchUsers
            : quickSwitchUsers.filter(
                  (user) =>
                      user.name.toLowerCase().includes(normalizedQuery) ||
                      user.email.toLowerCase().includes(normalizedQuery),
              );

    function switchTo(user: QuickSwitchUser | null): void {
        if (!user || user.id === auth.user.id || processing) {
            return;
        }

        router.post(
            loginAs.url({ user: user.id }),
            {},
            {
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
            },
        );
    }

    return (
        <div className="grid gap-1.5 rounded-md border border-dashed border-amber-500/60 bg-amber-50/50 p-2 group-data-[collapsible=icon]:hidden dark:bg-amber-950/20">
            <div className="flex items-center gap-1.5 px-0.5">
                <Repeat className="size-3.5 text-amber-600" />
                <label
                    htmlFor="quick-switch-user"
                    className="text-xs font-medium text-sidebar-foreground"
                >
                    {__('Switch user')}
                </label>
                {processing && <Spinner className="size-3.5" />}
                <span className="ml-auto rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">
                    {__('Dev only')}
                </span>
            </div>

            <Combobox
                value={currentUser}
                onChange={switchTo}
                onClose={() => setQuery('')}
                disabled={processing}
                by="id"
                immediate
            >
                <div className="relative">
                    <ComboboxInput
                        id="quick-switch-user"
                        className="flex h-8 w-full min-w-0 rounded-md border border-input bg-background px-2.5 py-1 pr-8 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
                        displayValue={(user: QuickSwitchUser | null) =>
                            user?.name ?? ''
                        }
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder={__('Search user by name or email')}
                        autoComplete="off"
                        data-test="quick-switch-user"
                    />
                    <ComboboxButton className="absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground">
                        <ChevronsUpDown className="size-4" />
                    </ComboboxButton>
                </div>

                <ComboboxOptions
                    anchor="bottom start"
                    className="z-50 max-h-72 w-(--input-width) min-w-64 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md [--anchor-gap:4px] empty:invisible"
                >
                    {filteredUsers.length === 0 && (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground">
                            {__('No users found.')}
                        </div>
                    )}
                    {filteredUsers.map((user) => (
                        <ComboboxOption
                            key={user.id}
                            value={user}
                            className="group flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm select-none data-focus:bg-accent data-focus:text-accent-foreground"
                        >
                            <Check className="invisible size-4 shrink-0 group-data-selected:visible" />
                            <div className="flex min-w-0 flex-1 flex-col">
                                <span className="truncate font-medium">
                                    {user.name}
                                </span>
                                <span className="truncate text-xs text-muted-foreground">
                                    {user.email}
                                </span>
                            </div>
                            {!user.is_active && (
                                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                    {__('Inactive')}
                                </span>
                            )}
                        </ComboboxOption>
                    ))}
                </ComboboxOptions>
            </Combobox>
        </div>
    );
}

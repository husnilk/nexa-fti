import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    CloudDownload,
    KeyRound,
    Link2,
    MoreHorizontal,
    Pencil,
    Plus,
    Server,
    Trash2,
    Unlink,
    UserPlus,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import AccountController from '@/actions/App/Http/Controllers/Hr/AccountController';
import EmployeeAccountController from '@/actions/App/Http/Controllers/Hr/EmployeeAccountController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDebounce } from '@/hooks/use-debounce';
import { __, intlLocale } from '@/lib/i18n';
import { initials } from '@/pages/accounts/components/account-utils';
import { index as accountsIndex } from '@/routes/accounts';
import { index as sisterAccountsIndex } from '@/routes/sister-accounts';
import type { Account, AccountHolder } from '@/types/account';
import type { AccountEmployee } from '@/types/account';
import { AccountFormModal } from './components/account-form-modal';
import { AccountLogo } from './components/account-logo';
import { EmployeeAccountFormModal } from './components/employee-account-form-modal';

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type PageProps = {
    account: Account;
    holders: {
        data: AccountHolder[];
        links: PaginationLink[];
        from: number | null;
        to: number | null;
        total: number;
    };
    employees: AccountEmployee[];
    filters: { search?: string | null };
};

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
});

function paginationLabel(label: string): string {
    return label.replace('&laquo;', '«').replace('&raquo;', '»');
}

export default function AccountShow({
    account,
    holders,
    employees,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 500);
    const isFirstRender = useRef(true);
    const [linkOpen, setLinkOpen] = useState(false);
    const [linkKey, setLinkKey] = useState(0);
    const [editing, setEditing] = useState<AccountHolder | null>(null);
    const [unlinking, setUnlinking] = useState<AccountHolder | null>(null);
    const [renameOpen, setRenameOpen] = useState(false);
    const [renameKey, setRenameKey] = useState(0);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;

            return;
        }

        router.get(
            AccountController.show.url(account.id),
            { search: debouncedSearch || undefined },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }, [debouncedSearch, account.id]);

    function openLink(holder: AccountHolder | null): void {
        setEditing(holder);
        setLinkKey((key) => key + 1);
        setLinkOpen(true);
    }

    function unlink(): void {
        if (!unlinking) {
            return;
        }

        router.delete(
            EmployeeAccountController.destroy.url({
                account: account.id,
                employee_account: unlinking.id,
            }),
            {
                preserveScroll: true,
                onSuccess: () => {
                    setUnlinking(null);
                    toast.success(__('Employee unlinked from the account.'));
                },
            },
        );
    }

    return (
        <>
            <Head title={account.name} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={account.name}
                    description={__(
                        'Employees holding this account and their ID in it.',
                    )}
                    actions={
                        <>
                            {account.is_sister && (
                                <Button
                                    variant="outline"
                                    asChild
                                    className="cursor-pointer gap-2"
                                >
                                    <Link href={sisterAccountsIndex()}>
                                        <CloudDownload className="size-4" />
                                        {__('SISTER Data')}
                                    </Link>
                                </Button>
                            )}
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setRenameKey((key) => key + 1);
                                    setRenameOpen(true);
                                }}
                                className="cursor-pointer gap-2"
                            >
                                <Pencil className="size-4" />
                                {__('Edit')}
                            </Button>
                            <Button
                                onClick={() => openLink(null)}
                                disabled={employees.length === 0}
                                className="cursor-pointer gap-2"
                            >
                                <UserPlus className="size-4" />
                                {__('Link Employee')}
                            </Button>
                        </>
                    }
                >
                    <Link
                        href={accountsIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Accounts')}
                    </Link>
                    <AccountLogo account={account} size="lg" className="mb-3" />
                </PageHeader>

                {account.server_url && (
                    <p className="-mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                        <Server className="size-4 shrink-0" />
                        <span>{__('Server URL')}:</span>
                        <a
                            href={account.server_url}
                            target="_blank"
                            rel="noreferrer"
                            className="truncate font-mono text-foreground underline-offset-4 hover:underline"
                        >
                            {account.server_url}
                        </a>
                    </p>
                )}

                <StatGroup>
                    <Stat
                        label={__('Linked Employees')}
                        icon={<Link2 className="size-5" />}
                        value={account.employee_accounts_count}
                    />
                    <Stat
                        label={__('Not Linked')}
                        icon={<UserPlus className="size-5" />}
                        value={employees.length}
                        hint={__('Active employees without this account')}
                    />
                    <Stat
                        label={__('Account')}
                        icon={<KeyRound className="size-5" />}
                        value={account.name}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__(
                                'Search name, NIP or account ID...',
                            )}
                        />
                    }
                    footer={
                        holders.total > 0 && (
                            <div className="flex w-full flex-col items-center justify-between gap-3 sm:flex-row">
                                <span>
                                    {__('Showing :from–:to of :total', {
                                        from: holders.from ?? 0,
                                        to: holders.to ?? 0,
                                        total: holders.total,
                                    })}
                                </span>
                                {holders.links.length > 3 && (
                                    <div className="flex flex-wrap gap-1">
                                        {holders.links.map((link, i) =>
                                            link.url ? (
                                                <Button
                                                    key={i}
                                                    asChild
                                                    variant={
                                                        link.active
                                                            ? 'default'
                                                            : 'outline'
                                                    }
                                                    size="sm"
                                                    className="cursor-pointer"
                                                >
                                                    <Link
                                                        href={link.url}
                                                        preserveScroll
                                                        preserveState
                                                    >
                                                        {paginationLabel(
                                                            link.label,
                                                        )}
                                                    </Link>
                                                </Button>
                                            ) : (
                                                <Button
                                                    key={i}
                                                    variant="outline"
                                                    size="sm"
                                                    disabled
                                                >
                                                    {paginationLabel(
                                                        link.label,
                                                    )}
                                                </Button>
                                            ),
                                        )}
                                    </div>
                                )}
                            </div>
                        )
                    }
                >
                    <table className="w-full min-w-[800px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Employee')}</th>
                                <th className="px-6 py-3">
                                    {__('Organization')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Account ID')}
                                </th>
                                <th className="w-40 px-6 py-3">
                                    {__('Updated')}
                                </th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {holders.data.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        {filters.search ? (
                                            <EmptyState
                                                icon={
                                                    <Link2 className="size-6" />
                                                }
                                                title={__(
                                                    'No employees found matching the filters.',
                                                )}
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <Link2 className="size-6" />
                                                }
                                                title={__(
                                                    'No employees hold this account yet',
                                                )}
                                                action={
                                                    employees.length > 0 && (
                                                        <Button
                                                            variant="outline"
                                                            onClick={() =>
                                                                openLink(null)
                                                            }
                                                            className="cursor-pointer gap-2"
                                                        >
                                                            <Plus className="size-4" />
                                                            {__(
                                                                'Link Employee',
                                                            )}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                holders.data.map((holder) => (
                                    <tr
                                        key={holder.id}
                                        className="group transition-colors hover:bg-muted/50"
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-xs font-semibold text-primary">
                                                    {initials(
                                                        holder.employee.name,
                                                    )}
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {holder.employee.name}
                                                    </p>
                                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                                        {
                                                            holder.employee
                                                                .emp_number
                                                        }
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="max-w-xs px-6 py-4">
                                            {holder.employee.organization ? (
                                                <span className="line-clamp-2 text-foreground">
                                                    {
                                                        holder.employee
                                                            .organization.name
                                                    }
                                                </span>
                                            ) : (
                                                <span className="text-muted-foreground">
                                                    —
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="rounded-sm border bg-muted/40 px-2 py-0.5 font-mono text-xs text-foreground">
                                                {holder.employee_account_id}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {dateFormatter.format(
                                                new Date(holder.updated_at),
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex justify-end">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        asChild
                                                    >
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label={__(
                                                                'Actions',
                                                            )}
                                                            className="size-8 cursor-pointer text-muted-foreground"
                                                        >
                                                            <MoreHorizontal className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="w-48"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                openLink(holder)
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Pencil className="size-4" />
                                                            {__(
                                                                'Edit Account ID',
                                                            )}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                setUnlinking(
                                                                    holder,
                                                                )
                                                            }
                                                            className="cursor-pointer text-destructive focus:text-destructive"
                                                        >
                                                            <Unlink className="size-4" />
                                                            {__('Unlink')}
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <EmployeeAccountFormModal
                key={`link-${linkKey}`}
                open={linkOpen}
                onOpenChange={setLinkOpen}
                account={account}
                holder={editing}
                employees={employees}
            />

            <AccountFormModal
                key={`rename-${renameKey}`}
                open={renameOpen}
                onOpenChange={setRenameOpen}
                account={account}
            />

            <Dialog
                open={unlinking !== null}
                onOpenChange={(open) => !open && setUnlinking(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Unlink Employee')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Remove :employee from :account? Their account ID :id is forgotten.',
                                {
                                    employee: unlinking?.employee.name ?? '',
                                    account: account.name,
                                    id: unlinking?.employee_account_id ?? '',
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setUnlinking(null)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={unlink}
                            className="cursor-pointer gap-2"
                        >
                            <Trash2 className="size-4" />
                            {__('Unlink')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

AccountShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Accounts'), href: accountsIndex() },
        { title: __('Account'), href: '' },
    ],
};

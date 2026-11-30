import { Head, Link, router } from '@inertiajs/react';
import {
    ChevronRight,
    CloudDownload,
    KeyRound,
    Link2,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import AccountController from '@/actions/App/Http/Controllers/Hr/AccountController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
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
import { __, intlLocale } from '@/lib/i18n';
import { HrConfigurationMenu } from '@/pages/employees/components/hr-configuration-menu';
import { index as accountsIndex, show as accountShow } from '@/routes/accounts';
import { index as sisterAccountsIndex } from '@/routes/sister-accounts';
import type { Account } from '@/types/account';
import { AccountFormModal } from './components/account-form-modal';
import { AccountLogo } from './components/account-logo';

type PageProps = {
    accounts: Account[];
    employeeCount: number;
};

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
});

export default function AccountsIndex({ accounts, employeeCount }: PageProps) {
    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Account | null>(null);
    const [deleting, setDeleting] = useState<Account | null>(null);

    const term = search.trim().toLowerCase();
    const visible = accounts.filter((account) =>
        account.name.toLowerCase().includes(term),
    );
    const linkCount = accounts.reduce(
        (sum, account) => sum + account.employee_accounts_count,
        0,
    );

    function openForm(account: Account | null): void {
        setEditing(account);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyAccount(): void {
        if (!deleting) {
            return;
        }

        router.delete(AccountController.destroy.url(deleting.id), {
            preserveScroll: true,
            onSuccess: () => {
                setDeleting(null);
                toast.success(__('Account deleted successfully.'));
            },
        });
    }

    return (
        <>
            <Head title={__('Accounts')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Accounts')}
                    description={__(
                        'Accounts employees hold in other systems. Open an account to link employees with their ID in it.',
                    )}
                    actions={
                        <>
                            <HrConfigurationMenu current="accounts" />
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Account')}
                            </Button>
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Accounts')}
                        icon={<KeyRound className="size-5" />}
                        value={accounts.length}
                    />
                    <Stat
                        label={__('Linked Employees')}
                        icon={<Link2 className="size-5" />}
                        value={linkCount}
                        hint={__('Across all accounts')}
                    />
                    <Stat
                        label={__('Active Employees')}
                        icon={<Users className="size-5" />}
                        value={employeeCount}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__('Search accounts...')}
                        />
                    }
                    footer={
                        visible.length > 0 &&
                        __('Showing :count of :total accounts', {
                            count: visible.length,
                            total: accounts.length,
                        })
                    }
                >
                    <table className="w-full min-w-[640px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Account')}</th>
                                <th className="w-48 px-6 py-3 text-right">
                                    {__('Linked Employees')}
                                </th>
                                <th className="w-40 px-6 py-3">
                                    {__('Updated')}
                                </th>
                                <th className="w-48 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {visible.length === 0 ? (
                                <tr>
                                    <td colSpan={4}>
                                        {accounts.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <KeyRound className="size-6" />
                                                }
                                                title={__('No accounts yet')}
                                                description={__(
                                                    'Add an account, then link the employees who hold it.',
                                                )}
                                                action={
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Account')}
                                                    </Button>
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <KeyRound className="size-6" />
                                                }
                                                title={__(
                                                    'No accounts match your search',
                                                )}
                                            />
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                visible.map((account) => (
                                    <tr
                                        key={account.id}
                                        onClick={() =>
                                            router.visit(
                                                accountShow.url(account.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <AccountLogo
                                                    account={account}
                                                />
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {account.name}
                                                    </p>
                                                    {account.server_url && (
                                                        <p className="truncate font-mono text-xs text-muted-foreground">
                                                            {account.server_url}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {account.employee_accounts_count}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {account.updated_at
                                                ? dateFormatter.format(
                                                      new Date(
                                                          account.updated_at,
                                                      ),
                                                  )
                                                : '—'}
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="flex items-center justify-end gap-1">
                                                {account.is_sister && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                        className="cursor-pointer gap-1.5"
                                                    >
                                                        <Link
                                                            href={sisterAccountsIndex()}
                                                        >
                                                            <CloudDownload className="size-3.5" />
                                                            {__('SISTER Data')}
                                                        </Link>
                                                    </Button>
                                                )}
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
                                                        className="w-44"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                router.visit(
                                                                    accountShow.url(
                                                                        account.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <ChevronRight className="size-4" />
                                                            {__('Open')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                openForm(
                                                                    account,
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Pencil className="size-4" />
                                                            {__('Edit')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                setDeleting(
                                                                    account,
                                                                )
                                                            }
                                                            className="cursor-pointer text-destructive focus:text-destructive"
                                                        >
                                                            <Trash2 className="size-4" />
                                                            {__('Delete')}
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

            <AccountFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                account={editing}
            />

            <Dialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Delete Account')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Delete the account ":name"? Its links to :count employees are removed too. This cannot be undone.',
                                {
                                    name: deleting?.name ?? '',
                                    count:
                                        deleting?.employee_accounts_count ?? 0,
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeleting(null)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={destroyAccount}
                            className="cursor-pointer"
                        >
                            {__('Delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

AccountsIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Accounts'), href: accountsIndex() },
    ],
};

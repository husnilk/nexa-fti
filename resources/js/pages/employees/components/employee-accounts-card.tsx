import { Link, router } from '@inertiajs/react';
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import EmployeeAccountController from '@/actions/App/Http/Controllers/Hr/EmployeeAccountController';
import { EmptyState, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { __ } from '@/lib/i18n';
import { AccountLogo } from '@/pages/accounts/components/account-logo';
import { index as accountsIndex } from '@/routes/accounts';
import type { EmployeeAccountLink, LinkableAccount } from '@/types/account';
import { AddRecordButton } from './add-record-button';
import { EmployeeAccountFormModal } from './employee-account-form-modal';

/**
 * The employee's accounts and their ID in each, where hr.admin can add,
 * edit and remove them.
 */
export function EmployeeAccountsCard({
    employeeId,
    links,
    accounts,
}: {
    employeeId: string;
    links: EmployeeAccountLink[];
    /** Every account, linked or not. */
    accounts: LinkableAccount[];
}) {
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EmployeeAccountLink | null>(null);
    const [removing, setRemoving] = useState<EmployeeAccountLink | null>(null);

    const linkedIds = new Set(links.map((link) => link.account.id));
    const available = accounts.filter((account) => !linkedIds.has(account.id));

    function openForm(link: EmployeeAccountLink | null): void {
        setEditing(link);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function removeLink(): void {
        if (!removing) {
            return;
        }

        router.delete(
            EmployeeAccountController.destroy.url({
                account: removing.account.id,
                employee_account: removing.id,
            }),
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRemoving(null);
                    toast.success(__('Account removed from the employee.'));
                },
            },
        );
    }

    return (
        <>
            <SectionCard
                title={__('Accounts')}
                icon={<KeyRound className="size-4" />}
                flush
                action={
                    available.length > 0 && (
                        <AddRecordButton onClick={() => openForm(null)} />
                    )
                }
            >
                {links.length === 0 ? (
                    <EmptyState
                        icon={<KeyRound className="size-6" />}
                        title={__('No accounts linked yet')}
                        description={
                            accounts.length === 0
                                ? __(
                                      'Create accounts first, then add them to employees.',
                                  )
                                : undefined
                        }
                        action={
                            accounts.length === 0 ? (
                                <Button asChild variant="outline">
                                    <Link href={accountsIndex()}>
                                        {__('Manage Accounts')}
                                    </Link>
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Account')}
                                </Button>
                            )
                        }
                    />
                ) : (
                    <ul className="divide-y">
                        {links.map((link) => (
                            <li
                                key={link.id}
                                className="flex items-center gap-3 px-6 py-3"
                            >
                                <AccountLogo account={link.account} />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-foreground">
                                        {link.account.name}
                                    </p>
                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                        {link.employee_account_id}
                                    </p>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={__('Edit Account ID')}
                                    onClick={() => openForm(link)}
                                    className="size-8 cursor-pointer text-muted-foreground"
                                >
                                    <Pencil className="size-4" />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={__('Remove')}
                                    onClick={() => setRemoving(link)}
                                    className="size-8 cursor-pointer text-muted-foreground hover:text-destructive"
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <EmployeeAccountFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                employeeId={employeeId}
                link={editing}
                accounts={available}
            />

            <Dialog
                open={removing !== null}
                onOpenChange={(open) => !open && setRemoving(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Remove Account')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Remove :account from this employee? Their account ID :id is forgotten.',
                                {
                                    account: removing?.account.name ?? '',
                                    id: removing?.employee_account_id ?? '',
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setRemoving(null)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={removeLink}
                            className="cursor-pointer"
                        >
                            {__('Remove')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

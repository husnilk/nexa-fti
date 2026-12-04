import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import EmployeeAccountController from '@/actions/App/Http/Controllers/Hr/EmployeeAccountController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { __ } from '@/lib/i18n';
import { AccountLogo } from '@/pages/accounts/components/account-logo';
import type { EmployeeAccountLink, LinkableAccount } from '@/types/account';

/**
 * Add an account to the employee, or change their ID in one, from the
 * employee page. Mount with a fresh `key` per open.
 */
export function EmployeeAccountFormModal({
    open,
    onOpenChange,
    employeeId,
    link,
    accounts,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employeeId: string;
    /** The link being edited; null adds a new account. */
    link: EmployeeAccountLink | null;
    /** Accounts the employee doesn't hold yet. */
    accounts: LinkableAccount[];
}) {
    const isEdit = link !== null;
    const { data, setData, transform, post, put, processing, errors } = useForm(
        {
            account_id: link?.account.id ?? '',
            employee_account_id: link?.employee_account_id ?? '',
        },
    );

    // The account and employee of an existing link cannot change.
    transform((values) =>
        isEdit
            ? { employee_account_id: values.employee_account_id }
            : {
                  employee_id: employeeId,
                  employee_account_id: values.employee_account_id,
              },
    );

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
                toast.success(
                    isEdit
                        ? __('Account ID updated successfully.')
                        : __('Account added to the employee.'),
                );
            },
        };

        if (link) {
            put(
                EmployeeAccountController.update.url({
                    account: link.account.id,
                    employee_account: link.id,
                }),
                options,
            );
        } else {
            post(EmployeeAccountController.store.url(data.account_id), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? __('Edit Account ID') : __('Add Account')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                "The employee's ID, username or number in the account.",
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-5">
                        <div className="grid gap-2">
                            <Label htmlFor="employee-account-account">
                                {__('Account')}
                            </Label>
                            {link ? (
                                <div className="flex items-center gap-3 rounded-md border bg-muted/40 px-3 py-2">
                                    <AccountLogo
                                        account={link.account}
                                        size="sm"
                                    />
                                    <span className="text-sm font-medium text-foreground">
                                        {link.account.name}
                                    </span>
                                </div>
                            ) : (
                                <Select
                                    value={data.account_id}
                                    onValueChange={(value) =>
                                        setData('account_id', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="employee-account-account"
                                        className="w-full"
                                    >
                                        <SelectValue
                                            placeholder={__(
                                                'Select an account',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {accounts.map((account) => (
                                            <SelectItem
                                                key={account.id}
                                                value={account.id}
                                            >
                                                {account.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                            <InputError
                                message={
                                    (errors as Record<string, string>)
                                        .employee_id
                                }
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="employee-account-id">
                                {__('Account ID')}
                            </Label>
                            <Input
                                id="employee-account-id"
                                value={data.employee_account_id}
                                onChange={(e) =>
                                    setData(
                                        'employee_account_id',
                                        e.target.value,
                                    )
                                }
                                maxLength={255}
                                className="font-mono"
                                autoFocus={isEdit}
                                required
                            />
                            <InputError message={errors.employee_account_id} />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            disabled={
                                processing ||
                                data.account_id === '' ||
                                data.employee_account_id.trim() === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Account')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

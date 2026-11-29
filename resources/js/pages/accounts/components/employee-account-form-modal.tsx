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
import { __ } from '@/lib/i18n';
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import type { Account, AccountHolder } from '@/types/account';
import type { AccountEmployee } from '@/types/account';

/**
 * Link an employee to an account, or change the account ID of an existing
 * link. Mount with a fresh `key` per open.
 */
export function EmployeeAccountFormModal({
    open,
    onOpenChange,
    account,
    holder,
    employees,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    account: Pick<Account, 'id' | 'name'>;
    /** The link being edited; null links a new employee. */
    holder: AccountHolder | null;
    /** Employees who don't hold the account yet. */
    employees: AccountEmployee[];
}) {
    const isEdit = holder !== null;
    const { data, setData, transform, post, put, processing, errors } = useForm(
        {
            employee_id: '',
            employee_account_id: holder?.employee_account_id ?? '',
        },
    );

    // The employee of an existing link cannot change.
    transform((values) =>
        isEdit ? { employee_account_id: values.employee_account_id } : values,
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
                        : __('Employee linked to the account.'),
                );
            },
        };

        if (holder) {
            put(
                EmployeeAccountController.update.url({
                    account: account.id,
                    employee_account: holder.id,
                }),
                options,
            );
        } else {
            post(EmployeeAccountController.store.url(account.id), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Account ID')
                                : __('Link Employee')}
                        </DialogTitle>
                        <DialogDescription>{account.name}</DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-5">
                        <div className="grid gap-2">
                            <Label htmlFor="employee-account-employee">
                                {__('Employee')}
                            </Label>
                            {holder ? (
                                <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
                                    <p className="font-medium text-foreground">
                                        {holder.employee.name}
                                    </p>
                                    <p className="font-mono text-xs text-muted-foreground">
                                        {holder.employee.emp_number}
                                    </p>
                                </div>
                            ) : (
                                <EmployeeCombobox
                                    id="employee-account-employee"
                                    employees={employees}
                                    value={data.employee_id}
                                    onChange={(id) =>
                                        setData('employee_id', id)
                                    }
                                    placeholder={__('Select an employee')}
                                />
                            )}
                            <InputError message={errors.employee_id} />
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
                                placeholder={__(
                                    "The employee's ID, username or number in this account",
                                )}
                                maxLength={255}
                                className="font-mono"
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
                                (!isEdit && data.employee_id === '') ||
                                data.employee_account_id.trim() === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Link Employee')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

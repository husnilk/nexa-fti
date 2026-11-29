import { useForm } from '@inertiajs/react';
import { ArrowRight, Send } from 'lucide-react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import EmployeeTransferController from '@/actions/App/Http/Controllers/Hr/EmployeeTransferController';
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
import { EmployeeCombobox } from '@/pages/employee-transfers/components/employee-combobox';
import type {
    TransferableEmployee,
    TransferOrganization,
} from '@/types/employee-transfer';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employees: TransferableEmployee[];
    /** The requester's organization; every request moves employees into it. */
    destination: TransferOrganization;
};

/**
 * Request to move an employee from another organization into the user's own.
 * Mount with a fresh `key` per open.
 */
export function TransferRequestModal({
    open,
    onOpenChange,
    employees,
    destination,
}: Props) {
    const { data, setData, post, processing, errors } = useForm({
        employee_id: '',
        transfer_date: '',
        decree_number: '',
    });

    const employee = employees.find((option) => option.id === data.employee_id);

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(EmployeeTransferController.store.url(), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
            onError: () =>
                toast.error(__('The transfer request could not be sent.')),
        });
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>{__('Request Transfer')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Ask another organization to transfer one of its employees to yours. Their HR manager approves or rejects the request.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="transfer-employee">
                            {__('Employee')}
                            <span className="text-destructive"> *</span>
                        </Label>
                        <EmployeeCombobox
                            id="transfer-employee"
                            employees={employees}
                            value={data.employee_id}
                            onChange={(id) => setData('employee_id', id)}
                            invalid={!!errors.employee_id}
                        />
                        <InputError message={errors.employee_id} />
                    </div>

                    <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
                        <div className="grid gap-2">
                            <Label htmlFor="transfer-original">
                                {__('Original Organization')}
                            </Label>
                            <Input
                                id="transfer-original"
                                value={employee?.organization?.name ?? ''}
                                placeholder={__('Select an employee first')}
                                disabled
                            />
                        </div>
                        <ArrowRight className="mb-2.5 hidden size-4 text-muted-foreground sm:block" />
                        <div className="grid gap-2">
                            <Label htmlFor="transfer-destination">
                                {__('Destination Organization')}
                            </Label>
                            <Input
                                id="transfer-destination"
                                value={destination.name}
                                disabled
                            />
                        </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                        <div className="grid content-start gap-2">
                            <Label htmlFor="transfer-date">
                                {__('Transfer Date')}
                                <span className="text-destructive"> *</span>
                            </Label>
                            <Input
                                id="transfer-date"
                                type="date"
                                value={data.transfer_date}
                                onChange={(e) =>
                                    setData('transfer_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.transfer_date} />
                        </div>
                        <div className="grid content-start gap-2">
                            <Label htmlFor="transfer-decree">
                                {__('Transfer Decree No.')}
                                <span className="text-destructive"> *</span>
                            </Label>
                            <Input
                                id="transfer-decree"
                                value={data.decree_number}
                                onChange={(e) =>
                                    setData('decree_number', e.target.value)
                                }
                                maxLength={255}
                                className="font-mono"
                                required
                            />
                            <InputError message={errors.decree_number} />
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
                            disabled={processing || !data.employee_id}
                            className="cursor-pointer gap-2"
                        >
                            <Send className="size-4" />
                            {__('Send Request')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import type { EmployeeTransfer } from '@/types/employee-transfer';

/**
 * Reject a transfer request with a reason. Mount with a fresh `key` per open.
 */
export function RejectTransferDialog({
    transfer,
    onClose,
}: {
    transfer: EmployeeTransfer | null;
    onClose: () => void;
}) {
    const { data, setData, post, processing, errors } = useForm({
        rejected_reason: '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        if (!transfer) {
            return;
        }

        post(EmployeeTransferController.reject.url(transfer.id), {
            preserveScroll: true,
            onSuccess: onClose,
        });
    }

    return (
        <Dialog
            open={transfer !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-5">
                    <DialogHeader>
                        <DialogTitle>{__('Reject Transfer')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                ':name stays in :organization. Tell the requester why.',
                                {
                                    name: transfer?.employee?.name ?? '',
                                    organization:
                                        transfer?.original_organization?.name ??
                                        '',
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="transfer-rejected-reason">
                            {__('Reason')}
                            <span className="text-destructive"> *</span>
                        </Label>
                        <Textarea
                            id="transfer-rejected-reason"
                            value={data.rejected_reason}
                            onChange={(e) =>
                                setData('rejected_reason', e.target.value)
                            }
                            rows={4}
                            maxLength={1000}
                            autoFocus
                            required
                        />
                        <InputError message={errors.rejected_reason} />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            variant="destructive"
                            disabled={processing}
                            className="cursor-pointer"
                        >
                            {__('Reject')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

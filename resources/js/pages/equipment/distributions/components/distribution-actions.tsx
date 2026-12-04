import { router, useForm } from '@inertiajs/react';
import { CircleCheck, CircleX, Undo2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import EquipmentDistributionController from '@/actions/App/Http/Controllers/EquipmentDistributionController';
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
import {
    ConfirmActionDialog,
    equipmentTitle,
} from '@/pages/equipment/usages/components/equipment-flow-utils';
import type { EquipmentDistributionRecord } from '@/types';

/** A step the recipient (or a manager, for returns) takes on a distribution. */
export type DistributionAction = 'accept' | 'reject' | 'return';

/** Who a distribution goes to: the employee, or the room. */
export function recipientName(
    distribution?: EquipmentDistributionRecord | null,
): string {
    return distribution?.employee?.name ?? distribution?.room?.name ?? '—';
}

/** Turn down equipment, with the reason. Mount with a fresh `key` per open. */
function RejectDistributionDialog({
    distribution,
    onClose,
}: {
    distribution: EquipmentDistributionRecord | null;
    onClose: () => void;
}) {
    const { data, setData, post, processing, errors } = useForm({ notes: '' });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        if (!distribution) {
            return;
        }

        post(EquipmentDistributionController.reject.url(distribution.id), {
            preserveScroll: true,
            onSuccess: onClose,
        });
    }

    return (
        <Dialog
            open={distribution !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>{__('Reject Equipment')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Turn down :equipment and tell the equipment manager why.',
                                {
                                    equipment: equipmentTitle(
                                        distribution?.equipment,
                                    ),
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="distribution-reject-notes">
                            {__('Reason')}
                        </Label>
                        <Textarea
                            id="distribution-reject-notes"
                            rows={4}
                            maxLength={1000}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder={__(
                                'e.g. The unit arrived damaged or is not what was agreed',
                            )}
                            autoFocus
                            required
                        />
                        <InputError message={errors.notes} />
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
                            disabled={processing || data.notes.trim() === ''}
                            className="cursor-pointer gap-2"
                        >
                            <CircleX className="size-4" />
                            {__('Reject')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/**
 * The confirmation pop-ups for accepting, rejecting and returning a
 * distribution. `pending` names the step being confirmed; null keeps them
 * closed.
 */
export function DistributionActionDialogs({
    pending,
    onClose,
}: {
    pending: {
        distribution: EquipmentDistributionRecord;
        action: DistributionAction;
    } | null;
    onClose: () => void;
}) {
    const [processing, setProcessing] = useState(false);

    const distribution = pending?.distribution ?? null;
    const action = pending?.action ?? null;
    const equipment = equipmentTitle(distribution?.equipment);

    function confirm(step: 'accept' | 'return'): void {
        if (!distribution) {
            return;
        }

        router.post(
            EquipmentDistributionController[step].url(distribution.id),
            {},
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => {
                    setProcessing(false);
                    onClose();
                },
            },
        );
    }

    return (
        <>
            <ConfirmActionDialog
                open={action === 'accept'}
                title={__('Accept Equipment')}
                description={__(
                    'Confirm that you received :equipment. It is marked as in use.',
                    { equipment },
                )}
                confirmLabel={__('Accept')}
                icon={<CircleCheck className="size-4" />}
                processing={processing}
                onCancel={onClose}
                onConfirm={() => confirm('accept')}
            />

            <ConfirmActionDialog
                open={action === 'return'}
                title={__('Record Return')}
                description={__(
                    'Confirm that :equipment has been returned. It becomes available again.',
                    { equipment },
                )}
                confirmLabel={__('Record Return')}
                icon={<Undo2 className="size-4" />}
                processing={processing}
                onCancel={onClose}
                onConfirm={() => confirm('return')}
            />

            <RejectDistributionDialog
                key={action === 'reject' ? distribution?.id : 'closed'}
                distribution={action === 'reject' ? distribution : null}
                onClose={onClose}
            />
        </>
    );
}

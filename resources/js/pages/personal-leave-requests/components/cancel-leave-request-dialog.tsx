import { router } from '@inertiajs/react';
import { useState } from 'react';
import PersonalLeaveRequestController from '@/actions/App/Http/Controllers/PersonalLeaveRequestController';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { __ } from '@/lib/i18n';

/** Ask before cancelling a leave request; `leaveRequestId` null keeps it closed. */
export function CancelLeaveRequestDialog({
    leaveRequestId,
    isDraft,
    onClose,
}: {
    leaveRequestId: string | null;
    isDraft: boolean;
    onClose: () => void;
}) {
    const [processing, setProcessing] = useState(false);

    function confirm(): void {
        if (!leaveRequestId) {
            return;
        }

        router.post(
            PersonalLeaveRequestController.cancel.url(leaveRequestId),
            {},
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: onClose,
            },
        );
    }

    return (
        <Dialog
            open={leaveRequestId !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>
                        {__('Cancel this leave request?')}
                    </DialogTitle>
                    <DialogDescription>
                        {isDraft
                            ? __(
                                  'The draft will be marked as cancelled and can no longer be submitted.',
                              )
                            : __(
                                  'Your approvers will no longer be able to act on it. This cannot be undone; submit a new request if you still need leave.',
                              )}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onClose}>
                        {__('Keep Request')}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={processing}
                        onClick={confirm}
                    >
                        {processing && <Spinner />}
                        {__('Cancel Request')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

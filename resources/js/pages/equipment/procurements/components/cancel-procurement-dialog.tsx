import { Ban } from 'lucide-react';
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

/** Confirm cancelling a draft or pending procurement; it is kept on record as cancelled. */
export function CancelProcurementDialog({
    open,
    number,
    processing = false,
    onClose,
    onConfirm,
}: {
    open: boolean;
    number: string;
    processing?: boolean;
    onClose: () => void;
    onConfirm: () => void;
}) {
    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{__('Cancel Procurement')}</DialogTitle>
                    <DialogDescription>
                        {__(
                            'Cancel procurement :number? It stays on record as cancelled and can no longer be approved.',
                            { number },
                        )}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        className="cursor-pointer"
                    >
                        {__('No, Keep it')}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={processing}
                        onClick={onConfirm}
                        className="cursor-pointer gap-2"
                    >
                        {processing ? <Spinner /> : <Ban className="size-4" />}
                        {__('Cancel Procurement')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

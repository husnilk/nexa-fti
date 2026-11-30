import { useForm } from '@inertiajs/react';
import { CircleCheck, CircleX } from 'lucide-react';
import type { FormEvent } from 'react';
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

export type ApprovalDecision = 'approve' | 'reject';

/**
 * Confirm approving or rejecting a request, with notes. Notes are optional for
 * an approval and required for a rejection. Mount with a fresh `key` per open.
 */
export function ApprovalDecisionDialog({
    decision,
    onOpenChange,
    url,
    description,
}: {
    /** The decision being confirmed; null keeps the dialog closed. */
    decision: ApprovalDecision | null;
    onOpenChange: (open: boolean) => void;
    /** Where to post the decision, e.g. the request's approve or reject URL. */
    url: string;
    description: string;
}) {
    const { data, setData, post, processing, errors } = useForm({ notes: '' });
    const isReject = decision === 'reject';

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(url, {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    return (
        <Dialog open={decision !== null} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isReject
                                ? __('Reject Request')
                                : __('Approve Request')}
                        </DialogTitle>
                        <DialogDescription>{description}</DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="decision-notes">
                            {__('Notes')}{' '}
                            {!isReject && (
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            )}
                        </Label>
                        <Textarea
                            id="decision-notes"
                            rows={4}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder={
                                isReject
                                    ? __('Explain why the request is rejected')
                                    : __('Add notes for this action...')
                            }
                            autoFocus
                            required={isReject}
                        />
                        <InputError message={errors.notes} />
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
                            variant={isReject ? 'destructive' : 'default'}
                            disabled={
                                processing ||
                                (isReject && data.notes.trim() === '')
                            }
                            className="cursor-pointer gap-2"
                        >
                            {isReject ? (
                                <CircleX className="size-4" />
                            ) : (
                                <CircleCheck className="size-4" />
                            )}
                            {isReject ? __('Reject') : __('Approve')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

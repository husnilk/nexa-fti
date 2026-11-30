import { useForm } from '@inertiajs/react';
import { CircleX, Hammer } from 'lucide-react';
import type { FormEvent } from 'react';
import { respond } from '@/actions/App/Http/Controllers/EquipmentMaintenanceRequestController';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';

export type MaintenanceResponse = 'in_progress' | 'rejected';

/**
 * Start work on an open maintenance request, optionally with a cost estimate,
 * or reject it with a reason. Mount with a fresh `key` per open.
 */
export function RespondModal({
    response,
    onOpenChange,
    requestId,
}: {
    /** The response being confirmed; null keeps the dialog closed. */
    response: MaintenanceResponse | null;
    onOpenChange: (open: boolean) => void;
    requestId: string;
}) {
    const { data, setData, post, transform, processing, errors } = useForm({
        notes: '',
        estimated_cost: '',
    });
    const isReject = response === 'rejected';

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        transform((values) => ({
            status: response,
            notes: values.notes,
            estimated_cost: isReject ? null : values.estimated_cost || null,
        }));

        post(respond.url(requestId), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    return (
        <Dialog open={response !== null} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isReject
                                ? __('Reject Request')
                                : __('Start Maintenance')}
                        </DialogTitle>
                        <DialogDescription>
                            {isReject
                                ? __(
                                      'Tell the reporter why this request will not be handled.',
                                  )
                                : __(
                                      'The request moves to In Progress so work can be logged against it.',
                                  )}
                        </DialogDescription>
                    </DialogHeader>

                    {!isReject && (
                        <div className="grid gap-2">
                            <Label htmlFor="respond-estimate">
                                {__('Estimated Cost')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="respond-estimate"
                                type="number"
                                min={0}
                                step="any"
                                value={data.estimated_cost}
                                onChange={(e) =>
                                    setData('estimated_cost', e.target.value)
                                }
                                placeholder="0"
                                className="tabular-nums"
                            />
                            <InputError message={errors.estimated_cost} />
                        </div>
                    )}

                    <div className="grid gap-2">
                        <Label htmlFor="respond-notes">
                            {isReject ? __('Reason') : __('Notes')}{' '}
                            {!isReject && (
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            )}
                        </Label>
                        <Textarea
                            id="respond-notes"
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
                                <Hammer className="size-4" />
                            )}
                            {isReject
                                ? __('Reject Request')
                                : __('Start Maintenance')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

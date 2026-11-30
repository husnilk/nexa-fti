import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import { addActivity } from '@/actions/App/Http/Controllers/EquipmentMaintenanceRequestController';
import InputError from '@/components/input-error';
import { SegmentedControl } from '@/components/management-ui';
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

type ActivityStatus = 'in_progress' | 'resolved';

/**
 * Log work done on a maintenance request, with what it cost, and keep it In
 * Progress or mark it Resolved. Mount with a fresh `key` per open.
 */
export function ActivityModal({
    open,
    onOpenChange,
    requestId,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    requestId: string;
}) {
    const { data, setData, post, processing, errors } = useForm({
        description: '',
        status: 'in_progress' as ActivityStatus,
        cost: '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(addActivity.url(requestId), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>{__('Update Progress')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Log the work done. Marking it resolved asks the reporter to verify the fix.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="activity-description">
                            {__('Work Done')}
                        </Label>
                        <Textarea
                            id="activity-description"
                            rows={4}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder={__(
                                'e.g. Replaced the power adapter and tested for an hour.',
                            )}
                            autoFocus
                            required
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="activity-cost">
                                {__('Cost')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="activity-cost"
                                type="number"
                                min={0}
                                step="any"
                                value={data.cost}
                                onChange={(e) =>
                                    setData('cost', e.target.value)
                                }
                                placeholder="0"
                                className="tabular-nums"
                            />
                            <InputError message={errors.cost} />
                        </div>
                        <div className="grid gap-2">
                            <Label>{__('New Status')}</Label>
                            <SegmentedControl<ActivityStatus>
                                value={data.status}
                                onChange={(value) => setData('status', value)}
                                options={[
                                    {
                                        value: 'in_progress',
                                        label: __('In Progress'),
                                    },
                                    {
                                        value: 'resolved',
                                        label: __('Resolved'),
                                    },
                                ]}
                            />
                            <InputError message={errors.status} />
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
                                processing || data.description.trim() === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {__('Save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

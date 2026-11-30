import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import { addLog } from '@/actions/App/Http/Controllers/RoomMaintenanceRequestController';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';

/**
 * Record what was done on a maintenance request and move it to In Progress or
 * Resolved. Mount with a fresh `key` per open.
 */
export function ProgressLogModal({
    open,
    onOpenChange,
    requestId,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    requestId: string;
}) {
    const { data, setData, post, processing, errors } = useForm({
        log: '',
        status: 'in_progress',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(addLog.url(requestId), {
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
                        <Label htmlFor="progress-log">
                            {__('Add Maintenance Log')}
                        </Label>
                        <Textarea
                            id="progress-log"
                            rows={4}
                            value={data.log}
                            onChange={(e) => setData('log', e.target.value)}
                            autoFocus
                            required
                        />
                        <InputError message={errors.log} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="progress-status">
                            {__('New Status')}
                        </Label>
                        <Select
                            value={data.status}
                            onValueChange={(value) => setData('status', value)}
                        >
                            <SelectTrigger id="progress-status">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="in_progress">
                                    {__('In Progress')}
                                </SelectItem>
                                <SelectItem value="resolved">
                                    {__('Resolved')}
                                </SelectItem>
                            </SelectContent>
                        </Select>
                        <InputError message={errors.status} />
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
                            disabled={processing || data.log.trim() === ''}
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

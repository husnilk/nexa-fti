import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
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
import { todayString } from '@/pages/employee-attendances/components/attendance-utils';
import { store as progressStore } from '@/routes/assignment-progresses';
import type { Assignment } from '@/types/hr';

/**
 * Log progress on an assignment, recorded for its assignee. Logging "Completed"
 * also completes the assignment. Mount with a fresh `key` per open.
 */
export function ProgressFormModal({
    open,
    onOpenChange,
    assignment,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    assignment: Assignment;
}) {
    const { data, setData, post, processing, errors } = useForm({
        assignment_id: assignment.id,
        description: '',
        progress_date: todayString(),
        status: 'in_progress' as 'in_progress' | 'completed',
        employee_id: assignment.assigned_to,
        created_by: assignment.assigned_to,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(progressStore.url(), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>{__('Log Progress')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Record progress for :name. Logging Completed also completes the assignment.',
                                {
                                    name:
                                        assignment.assigned_to_employee?.name ??
                                        '',
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="progress-date">{__('Date')}</Label>
                            <Input
                                id="progress-date"
                                type="date"
                                value={data.progress_date}
                                onChange={(e) =>
                                    setData('progress_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.progress_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="progress-status">
                                {__('Status')}
                            </Label>
                            <Select
                                value={data.status}
                                onValueChange={(value) =>
                                    setData(
                                        'status',
                                        value as 'in_progress' | 'completed',
                                    )
                                }
                            >
                                <SelectTrigger id="progress-status">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="in_progress">
                                        {__('In Progress')}
                                    </SelectItem>
                                    <SelectItem value="completed">
                                        {__('Completed')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <InputError message={errors.status} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="progress-description">
                            {__('What was done')}
                        </Label>
                        <Textarea
                            id="progress-description"
                            rows={4}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            autoFocus
                        />
                        <InputError message={errors.description} />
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
                            disabled={processing}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {__('Save Progress')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

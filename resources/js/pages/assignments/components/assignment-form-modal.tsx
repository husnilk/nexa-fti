import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import AssignmentController from '@/actions/App/Http/Controllers/AssignmentController';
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
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import { dateOf } from '@/pages/employee-attendances/components/attendance-utils';
import type {
    Assignment,
    AssignmentPriority,
    AssignmentStatus,
} from '@/types/hr';
import {
    assignmentPriorityLabels,
    assignmentStatusLabels,
} from './assignment-badges';

export type EmployeeOption = { id: string; name: string; emp_number: string };

const NO_PARENT = 'none';

/**
 * Add or edit an assignment. Mount with a fresh `key` per open.
 */
export function AssignmentFormModal({
    open,
    onOpenChange,
    assignment,
    employees,
    parentAssignments,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    assignment: Assignment | null;
    employees: EmployeeOption[];
    parentAssignments: { id: number; title: string }[];
}) {
    const isEdit = assignment !== null;
    const { data, setData, transform, post, put, processing, errors } = useForm(
        {
            title: assignment?.title ?? '',
            description: assignment?.description ?? '',
            assigned_by: assignment?.assigned_by ?? '',
            assigned_to: assignment?.assigned_to ?? '',
            parent_id: assignment?.parent_id
                ? String(assignment.parent_id)
                : NO_PARENT,
            start_date: assignment?.start_date
                ? dateOf(assignment.start_date)
                : '',
            due_date: assignment?.due_date ? dateOf(assignment.due_date) : '',
            status: (assignment?.status ?? 'assigned') as AssignmentStatus,
            priority: (assignment?.priority ?? 'medium') as AssignmentPriority,
        },
    );

    const parentOptions = parentAssignments.filter(
        (parent) => parent.id !== assignment?.id,
    );

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        transform((form) => ({
            ...form,
            parent_id:
                form.parent_id === NO_PARENT ? null : Number(form.parent_id),
            start_date: form.start_date || null,
            due_date: form.due_date || null,
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (assignment) {
            put(AssignmentController.update.url(assignment.id), options);
        } else {
            post(AssignmentController.store.url(), options);
        }
    }

    const isComplete =
        data.title.trim() !== '' &&
        data.assigned_by !== '' &&
        data.assigned_to !== '';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Assignment')
                                : __('New Assignment')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'A task given by one employee to another, with its schedule and priority.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="assignment-title">{__('Title')}</Label>
                        <Input
                            id="assignment-title"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            maxLength={255}
                            autoFocus
                            required
                        />
                        <InputError message={errors.title} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="assignment-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="assignment-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="assignment-by">
                                {__('Assigned By')}
                            </Label>
                            <EmployeeCombobox
                                id="assignment-by"
                                employees={employees}
                                value={data.assigned_by}
                                onChange={(id) => setData('assigned_by', id)}
                                placeholder={__('Select employee')}
                            />
                            <InputError message={errors.assigned_by} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="assignment-to">
                                {__('Assigned To')}
                            </Label>
                            <EmployeeCombobox
                                id="assignment-to"
                                employees={employees}
                                value={data.assigned_to}
                                onChange={(id) => setData('assigned_to', id)}
                                placeholder={__('Select employee')}
                            />
                            <InputError message={errors.assigned_to} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="assignment-start">
                                {__('Start Date')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="assignment-start"
                                type="date"
                                value={data.start_date}
                                onChange={(e) =>
                                    setData('start_date', e.target.value)
                                }
                            />
                            <InputError message={errors.start_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="assignment-due">
                                {__('Due Date')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="assignment-due"
                                type="date"
                                value={data.due_date}
                                min={data.start_date || undefined}
                                onChange={(e) =>
                                    setData('due_date', e.target.value)
                                }
                            />
                            <InputError message={errors.due_date} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="assignment-priority">
                                {__('Priority')}
                            </Label>
                            <Select
                                value={data.priority}
                                onValueChange={(value) =>
                                    setData(
                                        'priority',
                                        value as AssignmentPriority,
                                    )
                                }
                            >
                                <SelectTrigger id="assignment-priority">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {(
                                        Object.keys(
                                            assignmentPriorityLabels,
                                        ) as AssignmentPriority[]
                                    ).map((priority) => (
                                        <SelectItem
                                            key={priority}
                                            value={priority}
                                        >
                                            {__(
                                                assignmentPriorityLabels[
                                                    priority
                                                ],
                                            )}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.priority} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="assignment-status">
                                {__('Status')}
                            </Label>
                            <Select
                                value={data.status}
                                onValueChange={(value) =>
                                    setData('status', value as AssignmentStatus)
                                }
                            >
                                <SelectTrigger id="assignment-status">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {(
                                        Object.keys(
                                            assignmentStatusLabels,
                                        ) as AssignmentStatus[]
                                    ).map((status) => (
                                        <SelectItem key={status} value={status}>
                                            {__(assignmentStatusLabels[status])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.status} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="assignment-parent">
                                {__('Parent Assignment')}
                            </Label>
                            <Select
                                value={data.parent_id}
                                onValueChange={(value) =>
                                    setData('parent_id', value)
                                }
                            >
                                <SelectTrigger id="assignment-parent">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NO_PARENT}>
                                        {__('None')}
                                    </SelectItem>
                                    {parentOptions.map((parent) => (
                                        <SelectItem
                                            key={parent.id}
                                            value={String(parent.id)}
                                        >
                                            {parent.title}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.parent_id} />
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
                            disabled={processing || !isComplete}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit
                                ? __('Save Changes')
                                : __('Create Assignment')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

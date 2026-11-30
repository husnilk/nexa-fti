import { useForm } from '@inertiajs/react';
import { Plus, Send, Trash2, UserPlus } from 'lucide-react';
import type { FormEvent } from 'react';
import OvertimeRequestController from '@/actions/App/Http/Controllers/Hr/OvertimeRequestController';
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
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import { todayString } from '@/pages/employee-attendances/components/attendance-utils';

export type EmployeeOption = { id: string; name: string; emp_number: string };

type MemberForm = {
    employee_id: string;
    role: string;
    job_desc: string;
    planned_hours: string;
};

const emptyMember = (): MemberForm => ({
    employee_id: '',
    role: '',
    job_desc: '',
    planned_hours: '1',
});

/** A suggested request number, e.g. OT-20261130-4821; it can be edited. */
function suggestedRequestNumber(): string {
    const random = Math.floor(Math.random() * 10_000)
        .toString()
        .padStart(4, '0');

    return `OT-${todayString().replaceAll('-', '')}-${random}`;
}

/**
 * Submit an overtime request on someone's behalf, with the team members who
 * will work it. Mount with a fresh `key` per open.
 */
export function OvertimeRequestFormModal({
    open,
    onOpenChange,
    employees,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employees: EmployeeOption[];
}) {
    const { data, setData, post, processing, errors } = useForm({
        request_number: suggestedRequestNumber(),
        title: '',
        description: '',
        request_date: todayString(),
        planned_start_time: '',
        planned_end_time: '',
        submitted_by: '',
        members: [emptyMember()],
    });

    const memberErrors = errors as Record<string, string | undefined>;

    function updateMember(index: number, changes: Partial<MemberForm>): void {
        setData(
            'members',
            data.members.map((member, i) =>
                i === index ? { ...member, ...changes } : member,
            ),
        );
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(OvertimeRequestController.store.url(), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    const isComplete =
        data.request_number.trim() !== '' &&
        data.title.trim() !== '' &&
        data.planned_start_time !== '' &&
        data.planned_end_time !== '' &&
        data.submitted_by !== '' &&
        data.members.length > 0 &&
        data.members.every((member) => member.employee_id !== '');

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>{__('New Overtime Request')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Create a new overtime request with multiple members.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-[12rem_1fr]">
                        <div className="grid gap-2">
                            <Label htmlFor="overtime-number">
                                {__('Request Number')}
                            </Label>
                            <Input
                                id="overtime-number"
                                value={data.request_number}
                                onChange={(e) =>
                                    setData('request_number', e.target.value)
                                }
                                className="font-mono"
                                required
                            />
                            <InputError message={errors.request_number} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="overtime-title">
                                {__('Title')}
                            </Label>
                            <Input
                                id="overtime-title"
                                value={data.title}
                                onChange={(e) =>
                                    setData('title', e.target.value)
                                }
                                maxLength={255}
                                autoFocus
                                required
                            />
                            <InputError message={errors.title} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="overtime-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="overtime-description"
                            rows={2}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="overtime-date">
                                {__('Request Date')}
                            </Label>
                            <Input
                                id="overtime-date"
                                type="date"
                                value={data.request_date}
                                onChange={(e) =>
                                    setData('request_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.request_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="overtime-start">
                                {__('Planned Start')}
                            </Label>
                            <Input
                                id="overtime-start"
                                type="datetime-local"
                                value={data.planned_start_time}
                                onChange={(e) =>
                                    setData(
                                        'planned_start_time',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                            <InputError message={errors.planned_start_time} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="overtime-end">
                                {__('Planned End')}
                            </Label>
                            <Input
                                id="overtime-end"
                                type="datetime-local"
                                value={data.planned_end_time}
                                min={data.planned_start_time || undefined}
                                onChange={(e) =>
                                    setData('planned_end_time', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.planned_end_time} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="overtime-requester">
                            {__('Submitted By')}
                        </Label>
                        <EmployeeCombobox
                            id="overtime-requester"
                            employees={employees}
                            value={data.submitted_by}
                            onChange={(id) => setData('submitted_by', id)}
                            placeholder={__('Select employee')}
                        />
                        <InputError message={errors.submitted_by} />
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                                <UserPlus className="size-4 text-muted-foreground" />
                                {__('Team Members')}
                                <span className="rounded-sm bg-muted px-1.5 text-xs text-muted-foreground tabular-nums">
                                    {data.members.length}
                                </span>
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    setData('members', [
                                        ...data.members,
                                        emptyMember(),
                                    ])
                                }
                                className="cursor-pointer gap-1.5"
                            >
                                <Plus className="size-3.5" />
                                {__('Add Member')}
                            </Button>
                        </div>
                        <InputError message={errors.members} />

                        <div className="divide-y rounded-lg border">
                            {data.members.map((member, index) => (
                                <div
                                    key={index}
                                    className="grid gap-3 p-4 sm:grid-cols-[1fr_9rem_6rem_auto] sm:items-start"
                                >
                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor={`member-${index}-employee`}
                                            className="text-xs text-muted-foreground"
                                        >
                                            {__('Employee')}
                                        </Label>
                                        <EmployeeCombobox
                                            id={`member-${index}-employee`}
                                            employees={employees}
                                            value={member.employee_id}
                                            onChange={(id) =>
                                                updateMember(index, {
                                                    employee_id: id,
                                                })
                                            }
                                            placeholder={__('Select employee')}
                                        />
                                        <InputError
                                            message={
                                                memberErrors[
                                                    `members.${index}.employee_id`
                                                ]
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor={`member-${index}-role`}
                                            className="text-xs text-muted-foreground"
                                        >
                                            {__('Role')}
                                        </Label>
                                        <Input
                                            id={`member-${index}-role`}
                                            value={member.role}
                                            onChange={(e) =>
                                                updateMember(index, {
                                                    role: e.target.value,
                                                })
                                            }
                                            placeholder={__('e.g. Operator')}
                                        />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor={`member-${index}-hours`}
                                            className="text-xs text-muted-foreground"
                                        >
                                            {__('Hours')}
                                        </Label>
                                        <Input
                                            id={`member-${index}-hours`}
                                            type="number"
                                            min={0.5}
                                            step={0.5}
                                            value={member.planned_hours}
                                            onChange={(e) =>
                                                updateMember(index, {
                                                    planned_hours:
                                                        e.target.value,
                                                })
                                            }
                                            required
                                        />
                                        <InputError
                                            message={
                                                memberErrors[
                                                    `members.${index}.planned_hours`
                                                ]
                                            }
                                        />
                                    </div>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() =>
                                            setData(
                                                'members',
                                                data.members.filter(
                                                    (_, i) => i !== index,
                                                ),
                                            )
                                        }
                                        disabled={data.members.length === 1}
                                        aria-label={__('Remove member')}
                                        className="cursor-pointer text-muted-foreground hover:text-destructive sm:mt-6"
                                    >
                                        <Trash2 className="size-4" />
                                    </Button>
                                    <div className="grid gap-1.5 sm:col-span-4">
                                        <Label
                                            htmlFor={`member-${index}-job`}
                                            className="text-xs text-muted-foreground"
                                        >
                                            {__('Job Description')}{' '}
                                            <span className="font-normal">
                                                ({__('optional')})
                                            </span>
                                        </Label>
                                        <Input
                                            id={`member-${index}-job`}
                                            value={member.job_desc}
                                            onChange={(e) =>
                                                updateMember(index, {
                                                    job_desc: e.target.value,
                                                })
                                            }
                                        />
                                    </div>
                                </div>
                            ))}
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
                            <Send className="size-4" />
                            {__('Submit Request')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

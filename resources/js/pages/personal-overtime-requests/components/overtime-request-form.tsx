import { Link, useForm } from '@inertiajs/react';
import { NotebookText, Plus, Save, Send, Trash2, Users } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import {
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import type { OvertimeRequest } from '@/types';

export type EmployeeOption = { id: string; name: string; emp_number: string };

type MemberForm = {
    employee_id: string;
    role: string;
    job_desc: string;
    planned_hours: string;
};

const emptyMember = (employeeId = ''): MemberForm => ({
    employee_id: employeeId,
    role: '',
    job_desc: '',
    planned_hours: '1',
});

/**
 * A stored datetime as a `datetime-local` value. Read from the string itself,
 * so the wall-clock time the record was saved with is kept.
 */
export function toDateTimeInput(value: string | null | undefined): string {
    return value ? value.slice(0, 16).replace(' ', 'T') : '';
}

/**
 * The create and edit form of a personal overtime request: its details and
 * the team members who will work it. Without `overtimeRequest` it starts a new
 * request with the signed-in employee as the first member.
 */
export function OvertimeRequestForm({
    overtimeRequest,
    employees,
    currentEmployeeId,
    submitUrl,
    cancelUrl,
}: {
    overtimeRequest?: OvertimeRequest;
    employees: EmployeeOption[];
    currentEmployeeId: string;
    /** Where the form is sent: the store URL, or the request's update URL. */
    submitUrl: string;
    cancelUrl: string;
}) {
    const isEditing = overtimeRequest !== undefined;

    const { data, setData, post, put, processing, errors } = useForm({
        title: overtimeRequest?.title ?? '',
        description: overtimeRequest?.description ?? '',
        request_date: overtimeRequest
            ? dateOf(overtimeRequest.request_date)
            : todayString(),
        planned_start_time: toDateTimeInput(
            overtimeRequest?.planned_start_time,
        ),
        planned_end_time: toDateTimeInput(overtimeRequest?.planned_end_time),
        members: overtimeRequest?.members?.length
            ? overtimeRequest.members.map(
                  (member): MemberForm => ({
                      employee_id: member.employee_id,
                      role: member.role ?? '',
                      job_desc: member.job_desc ?? '',
                      planned_hours: String(Number(member.planned_hours)),
                  }),
              )
            : [emptyMember(currentEmployeeId)],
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

        if (isEditing) {
            put(submitUrl);
        } else {
            post(submitUrl);
        }
    }

    const isComplete =
        data.title.trim() !== '' &&
        data.planned_start_time !== '' &&
        data.planned_end_time !== '' &&
        data.members.length > 0 &&
        data.members.every((member) => member.employee_id !== '');

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <SectionCard
                title={__('Request Details')}
                icon={<NotebookText className="size-4" />}
            >
                <div className="grid gap-6">
                    <div className="grid gap-2">
                        <Label htmlFor="overtime-title">{__('Title')}</Label>
                        <Input
                            id="overtime-title"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder={__('Purpose of overtime...')}
                            maxLength={255}
                            autoFocus={!isEditing}
                            required
                        />
                        <InputError message={errors.title} />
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
                        <Label htmlFor="overtime-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="overtime-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder={__(
                                'Explain detail tasks or justification...',
                            )}
                        />
                        <InputError message={errors.description} />
                    </div>
                </div>
            </SectionCard>

            <SectionCard
                title={__('Team Members')}
                icon={<Users className="size-4" />}
                action={
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                            setData('members', [...data.members, emptyMember()])
                        }
                        className="cursor-pointer gap-1.5"
                    >
                        <Plus className="size-3.5" />
                        {__('Add Member')}
                    </Button>
                }
                flush
            >
                {errors.members && (
                    <div className="border-b px-6 py-3">
                        <InputError message={errors.members} />
                    </div>
                )}
                <div className="divide-y">
                    {data.members.map((member, index) => (
                        <div
                            key={index}
                            className="grid gap-3 px-6 py-4 sm:grid-cols-[1fr_12rem_6rem_auto] sm:items-start"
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
                                    placeholder={__('e.g. Developer, Support')}
                                />
                                <InputError
                                    message={
                                        memberErrors[`members.${index}.role`]
                                    }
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
                                            planned_hours: e.target.value,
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
                                    placeholder={__(
                                        'Specific tasks during overtime',
                                    )}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </SectionCard>

            <div className="flex justify-end gap-2">
                <Button
                    type="button"
                    variant="outline"
                    asChild
                    className="cursor-pointer"
                >
                    <Link href={cancelUrl}>{__('Cancel')}</Link>
                </Button>
                <Button
                    type="submit"
                    disabled={processing || !isComplete}
                    className="cursor-pointer gap-2"
                >
                    {isEditing ? (
                        <Save className="size-4" />
                    ) : (
                        <Send className="size-4" />
                    )}
                    {isEditing ? __('Save Changes') : __('Submit Request')}
                </Button>
            </div>
        </form>
    );
}

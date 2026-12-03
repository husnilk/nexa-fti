import { Link, useForm } from '@inertiajs/react';
import {
    CalendarClock,
    CalendarOff,
    Clock,
    MoonStar,
    NotebookText,
    Plus,
    Save,
    Send,
    ShieldCheck,
    Trash2,
    TriangleAlert,
    Briefcase,
    Users,
    Zap,
} from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import InputError from '@/components/input-error';
import { SectionCard } from '@/components/management-ui';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import {
    dateOf,
    formatAttendanceDate,
    formatDuration,
    timeOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import type { OvertimeRequest } from '@/types';

export type EmployeeOption = { id: string; name: string; emp_number: string };

/** Who approves the signed-in employee's overtime, or why no one can. */
export type ApprovalRoute = {
    level1: EmployeeOption | null;
    level2: EmployeeOption | null;
    /** The level 1 supervisor holds approval authority, so level 1 is approved automatically. */
    level1Automatic: boolean;
    error: string | null;
};

/** One approver on the approval route preview. */
function RouteStep({
    level,
    title,
    approver,
    note,
}: {
    level: number;
    title: string;
    approver: EmployeeOption;
    note?: string;
}) {
    return (
        <li className="flex items-start gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                {level}
            </span>
            <div className="min-w-0">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    {title}
                </p>
                <p className="truncate font-medium text-foreground">
                    {approver.name}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                    {approver.emp_number}
                </p>
                {note && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
                        <Zap className="size-3" />
                        {note}
                    </p>
                )}
            </div>
        </li>
    );
}

/** When overtime may be held and for how long (config/overtime.php). */
export type ScheduleRules = {
    /** Office hours as [start, end] by ISO weekday; days left out are days off. */
    officeHours: Record<string, [string, string]>;
    minHours: number;
    maxHoursWorkday: number;
    maxHoursDayOff: number;
    holidays: { date: string; name: string }[];
};

/** Whether a `YYYY-MM-DD` date is a working day, and its office hours if so. */
function dayInfo(
    rules: ScheduleRules,
    date: string,
): { holiday: string | null; officeHours: [string, string] | null } {
    const [year, month, day] = date.split('-').map(Number);
    const isoWeekday = new Date(year, month - 1, day).getDay() || 7;
    const holiday = rules.holidays.find((h) => h.date === date)?.name ?? null;

    return {
        holiday,
        officeHours: holiday
            ? null
            : (rules.officeHours[String(isoWeekday)] ?? null),
    };
}

/** The `YYYY-MM-DD` date after the given one. */
function nextDate(date: string): string {
    const [year, month, day] = date.split('-').map(Number);
    const next = new Date(year, month - 1, day + 1);

    return [
        next.getFullYear(),
        String(next.getMonth() + 1).padStart(2, '0'),
        String(next.getDate()).padStart(2, '0'),
    ].join('-');
}

function toMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);

    return hours * 60 + minutes;
}

/**
 * The schedule rule the planned period breaks, per field, mirroring the
 * server's check: no overlap with office hours on the overtime date or, past
 * midnight, the next day; and a duration within the day's limits.
 */
function scheduleProblems(
    rules: ScheduleRules,
    date: string,
    start: string,
    end: string,
    minutes: number | null,
): { start?: string; end?: string } {
    if (!date || minutes === null) {
        return {};
    }

    const problems: { start?: string; end?: string } = {};
    const startAt = toMinutes(start);
    const endAt = startAt + minutes;

    for (const [offset, day] of [
        [0, date],
        [24 * 60, nextDate(date)],
    ] as const) {
        const { officeHours } = dayInfo(rules, day);

        if (
            officeHours &&
            startAt < offset + toMinutes(officeHours[1]) &&
            endAt > offset + toMinutes(officeHours[0])
        ) {
            problems.start = __(
                'Overtime cannot be held during office hours (:start–:end).',
                { start: officeHours[0], end: officeHours[1] },
            );

            break;
        }
    }

    const isDayOff = dayInfo(rules, date).officeHours === null;
    const maxHours = isDayOff ? rules.maxHoursDayOff : rules.maxHoursWorkday;

    if (minutes < rules.minHours * 60 || minutes > maxHours * 60) {
        problems.end = __(
            isDayOff
                ? 'Overtime on a weekend or holiday must last between :min and :max hours.'
                : 'Overtime on a working day must last between :min and :max hours.',
            { min: rules.minHours, max: maxHours },
        );
    }

    return problems;
}

type MemberForm = {
    employee_id: string;
    role: string;
    job_desc: string;
    planned_hours: string;
};

const emptyMember = (employeeId = '', plannedHours = '1'): MemberForm => ({
    employee_id: employeeId,
    role: '',
    job_desc: '',
    planned_hours: plannedHours,
});

/**
 * A stored datetime as a `datetime-local` value. Read from the string itself,
 * so the wall-clock time the record was saved with is kept.
 */
export function toDateTimeInput(value: string | null | undefined): string {
    return value ? value.slice(0, 16).replace(' ', 'T') : '';
}

/**
 * Minutes from start to end, both `HH:MM`. An end earlier than the start runs
 * past midnight; null when either is missing or both are equal.
 */
function plannedMinutes(start: string, end: string): number | null {
    if (!start || !end || start === end) {
        return null;
    }

    const minutes = toMinutes(end) - toMinutes(start);

    return minutes > 0 ? minutes : minutes + 24 * 60;
}

/**
 * Planned hours for a duration, rounded down to the half hour the hours field
 * steps by, so they never run past the duration.
 */
function hoursFor(minutes: number | null): string | null {
    return minutes === null
        ? null
        : String(Math.max(0.5, Math.floor(minutes / 30) / 2));
}

/** A labelled field with its error underneath. */
function Field({
    id,
    label,
    hint,
    error,
    optional = false,
    className,
    children,
}: {
    id: string;
    label: string;
    hint?: string;
    /** Mark the field "(optional)" instead of required. */
    optional?: boolean;
    error?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('grid content-start gap-2', className)}>
            <Label htmlFor={id}>
                {label}{' '}
                {optional ? (
                    <span className="font-normal text-muted-foreground">
                        ({__('optional')})
                    </span>
                ) : (
                    <span className="text-destructive">*</span>
                )}
            </Label>
            {children}
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            <InputError message={error} />
        </div>
    );
}

/**
 * The create and edit form of a personal overtime request: what the overtime
 * is for, when it runs, and the team members who will work it. Without
 * `overtimeRequest` it starts a new request with the signed-in employee as the
 * first member.
 */
export function OvertimeRequestForm({
    overtimeRequest,
    employees,
    currentEmployeeId,
    submitUrl,
    cancelUrl,
    approvalRoute,
    scheduleRules,
}: {
    overtimeRequest?: OvertimeRequest;
    scheduleRules: ScheduleRules;
    employees: EmployeeOption[];
    currentEmployeeId: string;
    /** Shown on a new request: who will approve it. */
    approvalRoute?: ApprovalRoute;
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
        planned_start_time: timeOf(overtimeRequest?.planned_start_time ?? null),
        planned_end_time: timeOf(overtimeRequest?.planned_end_time ?? null),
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
    const routeError =
        approvalRoute?.error ?? memberErrors.approval ?? undefined;
    const minutes = plannedMinutes(
        data.planned_start_time,
        data.planned_end_time,
    );
    const endsNextDay =
        minutes !== null && data.planned_end_time < data.planned_start_time;
    const problems = scheduleProblems(
        scheduleRules,
        data.request_date,
        data.planned_start_time,
        data.planned_end_time,
        minutes,
    );
    const day = data.request_date
        ? dayInfo(scheduleRules, data.request_date)
        : null;
    const maxHours =
        day?.officeHours === null
            ? scheduleRules.maxHoursDayOff
            : scheduleRules.maxHoursWorkday;
    const totalHours = data.members.reduce(
        (sum, member) => sum + (Number(member.planned_hours) || 0),
        0,
    );

    /**
     * Change the start or end time. Members whose hours still follow the
     * planned duration are moved along with it; hours typed in by hand stay.
     */
    function setTime(
        field: 'planned_start_time' | 'planned_end_time',
        value: string,
    ): void {
        const next = { ...data, [field]: value };
        const previousHours = hoursFor(minutes);
        const nextHours = hoursFor(
            plannedMinutes(next.planned_start_time, next.planned_end_time),
        );

        setData({
            ...next,
            members:
                nextHours === null
                    ? next.members
                    : next.members.map((member) =>
                          member.planned_hours === previousHours ||
                          (previousHours === null &&
                              member.planned_hours === '1')
                              ? { ...member, planned_hours: nextHours }
                              : member,
                      ),
        });
    }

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

    const takenEmployeeIds = data.members.map((member) => member.employee_id);
    const isComplete =
        !approvalRoute?.error &&
        data.title.trim() !== '' &&
        data.description.trim() !== '' &&
        data.request_date !== '' &&
        minutes !== null &&
        !problems.start &&
        !problems.end &&
        data.members.length > 0 &&
        data.members.every(
            (member) =>
                member.employee_id !== '' &&
                member.job_desc.trim() !== '' &&
                Number(member.planned_hours) >= 0.5 &&
                Number(member.planned_hours) * 60 <= minutes,
        );

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <SectionCard
                title={__('Overtime Details')}
                icon={<NotebookText className="size-4" />}
            >
                <div className="grid gap-6">
                    <Field
                        id="overtime-title"
                        label={__('Title')}
                        error={errors.title}
                    >
                        <Input
                            id="overtime-title"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder={__('e.g. Server migration')}
                            maxLength={255}
                            autoFocus={!isEditing}
                            required
                        />
                    </Field>
                    <Field
                        id="overtime-description"
                        label={__('Description')}
                        hint={__(
                            'Why the work has to be done outside working hours.',
                        )}
                        error={errors.description}
                    >
                        <Textarea
                            id="overtime-description"
                            rows={4}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder={__(
                                'Explain detail tasks or justification...',
                            )}
                            required
                        />
                    </Field>
                </div>
            </SectionCard>

            <SectionCard
                title={__('Schedule')}
                icon={<CalendarClock className="size-4" />}
            >
                <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
                    <div className="grid gap-6 sm:grid-cols-3">
                        <Field
                            id="overtime-date"
                            label={__('Overtime Date')}
                            error={errors.request_date}
                        >
                            <Input
                                id="overtime-date"
                                type="date"
                                value={data.request_date}
                                onChange={(e) =>
                                    setData('request_date', e.target.value)
                                }
                                required
                            />
                        </Field>
                        <Field
                            id="overtime-start"
                            label={__('Start Time')}
                            error={errors.planned_start_time ?? problems.start}
                        >
                            <Input
                                id="overtime-start"
                                type="time"
                                value={data.planned_start_time}
                                onChange={(e) =>
                                    setTime(
                                        'planned_start_time',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                        </Field>
                        <Field
                            id="overtime-end"
                            label={__('End Time')}
                            error={errors.planned_end_time ?? problems.end}
                        >
                            <Input
                                id="overtime-end"
                                type="time"
                                value={data.planned_end_time}
                                onChange={(e) =>
                                    setTime('planned_end_time', e.target.value)
                                }
                                required
                            />
                        </Field>
                    </div>

                    <div className="flex min-w-48 items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                            <Clock className="size-5" />
                        </span>
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">
                                {__('Planned Duration')}
                            </p>
                            <p className="text-xl font-semibold tabular-nums">
                                {formatDuration(minutes)}
                            </p>
                            {data.request_date && (
                                <p className="truncate text-xs text-muted-foreground">
                                    {formatAttendanceDate(data.request_date, {
                                        weekday: 'long',
                                        day: 'numeric',
                                        month: 'short',
                                    })}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {day && (
                    <p
                        className={cn(
                            'mt-4 flex items-center gap-2 rounded-md px-3 py-2 text-xs',
                            day.officeHours
                                ? 'bg-muted text-muted-foreground'
                                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
                        )}
                    >
                        {day.officeHours ? (
                            <Briefcase className="size-3.5 shrink-0" />
                        ) : (
                            <CalendarOff className="size-3.5 shrink-0" />
                        )}
                        {day.officeHours
                            ? __(
                                  'Working day: overtime must be outside office hours (:start–:end) and last :min–:max hours.',
                                  {
                                      start: day.officeHours[0],
                                      end: day.officeHours[1],
                                      min: scheduleRules.minHours,
                                      max: maxHours,
                                  },
                              )
                            : __(':day: overtime may last :min–:max hours.', {
                                  day: day.holiday ?? __('Weekend'),
                                  min: scheduleRules.minHours,
                                  max: maxHours,
                              })}
                    </p>
                )}

                {endsNextDay && (
                    <p className="mt-4 flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                        <MoonStar className="size-3.5 shrink-0" />
                        {__(
                            'The end time is before the start time, so the overtime runs past midnight into the next day.',
                        )}
                    </p>
                )}
            </SectionCard>
            <SectionCard
                title={__('Team Members')}
                icon={<Users className="size-4" />}
                action={
                    <Badge variant="secondary" className="tabular-nums">
                        {__(':count members · :hours h planned', {
                            count: data.members.length,
                            hours: totalHours,
                        })}
                    </Badge>
                }
            >
                <p className="-mt-1 mb-5 text-sm text-muted-foreground">
                    {__(
                        'List everyone who will work this overtime, how many hours each will work and what they will do.',
                    )}
                </p>

                {errors.members && (
                    <InputError message={errors.members} className="mb-4" />
                )}

                <ol className="space-y-4">
                    {data.members.map((member, index) => {
                        const isCurrent =
                            member.employee_id !== '' &&
                            member.employee_id === currentEmployeeId;

                        return (
                            <li
                                key={index}
                                className="overflow-hidden rounded-lg border"
                            >
                                <div className="flex items-center justify-between gap-3 border-b bg-muted/30 px-4 py-2">
                                    <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                                        <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                                            {index + 1}
                                        </span>
                                        {__('Member :number', {
                                            number: index + 1,
                                        })}
                                        {isCurrent && (
                                            <Badge
                                                variant="secondary"
                                                className="font-normal"
                                            >
                                                {__('You')}
                                            </Badge>
                                        )}
                                    </p>
                                    {data.members.length > 1 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() =>
                                                setData(
                                                    'members',
                                                    data.members.filter(
                                                        (_, i) => i !== index,
                                                    ),
                                                )
                                            }
                                            className="h-7 cursor-pointer gap-1.5 px-2 text-xs text-muted-foreground hover:text-destructive"
                                        >
                                            <Trash2 className="size-3.5" />
                                            {__('Remove')}
                                        </Button>
                                    )}
                                </div>

                                <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
                                    <Field
                                        id={`member-${index}-employee`}
                                        label={__('Employee')}
                                        error={
                                            memberErrors[
                                                `members.${index}.employee_id`
                                            ]
                                        }
                                    >
                                        <EmployeeCombobox
                                            id={`member-${index}-employee`}
                                            employees={employees.filter(
                                                (employee) =>
                                                    employee.id ===
                                                        member.employee_id ||
                                                    !takenEmployeeIds.includes(
                                                        employee.id,
                                                    ),
                                            )}
                                            value={member.employee_id}
                                            onChange={(id) =>
                                                updateMember(index, {
                                                    employee_id: id,
                                                })
                                            }
                                            placeholder={__('Select employee')}
                                        />
                                    </Field>
                                    <Field
                                        id={`member-${index}-hours`}
                                        label={__('Planned Hours')}
                                        error={
                                            memberErrors[
                                                `members.${index}.planned_hours`
                                            ] ??
                                            (minutes !== null &&
                                            Number(member.planned_hours) * 60 >
                                                minutes
                                                ? __(
                                                      'Cannot be longer than the planned duration.',
                                                  )
                                                : undefined)
                                        }
                                    >
                                        <div className="relative">
                                            <Input
                                                id={`member-${index}-hours`}
                                                type="number"
                                                min={0.5}
                                                max={
                                                    minutes === null
                                                        ? undefined
                                                        : minutes / 60
                                                }
                                                step={0.5}
                                                inputMode="decimal"
                                                value={member.planned_hours}
                                                onChange={(e) =>
                                                    updateMember(index, {
                                                        planned_hours:
                                                            e.target.value,
                                                    })
                                                }
                                                className="pr-12 tabular-nums"
                                                required
                                            />
                                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                                                {__('hours')}
                                            </span>
                                        </div>
                                    </Field>

                                    <Field
                                        id={`member-${index}-role`}
                                        label={__('Role')}
                                        optional
                                        error={
                                            memberErrors[
                                                `members.${index}.role`
                                            ]
                                        }
                                        className="sm:col-span-2"
                                    >
                                        <Input
                                            id={`member-${index}-role`}
                                            value={member.role}
                                            onChange={(e) =>
                                                updateMember(index, {
                                                    role: e.target.value,
                                                })
                                            }
                                            placeholder={__(
                                                'e.g. Developer, Support',
                                            )}
                                        />
                                    </Field>

                                    <Field
                                        id={`member-${index}-job`}
                                        label={__('Job Description')}
                                        error={
                                            memberErrors[
                                                `members.${index}.job_desc`
                                            ]
                                        }
                                        className="sm:col-span-2"
                                    >
                                        <Textarea
                                            id={`member-${index}-job`}
                                            rows={2}
                                            value={member.job_desc}
                                            onChange={(e) =>
                                                updateMember(index, {
                                                    job_desc: e.target.value,
                                                })
                                            }
                                            placeholder={__(
                                                'Specific tasks during overtime',
                                            )}
                                            className="min-h-16"
                                            required
                                        />
                                    </Field>
                                </div>
                            </li>
                        );
                    })}
                </ol>

                <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                        setData('members', [
                            ...data.members,
                            emptyMember('', hoursFor(minutes) ?? '1'),
                        ])
                    }
                    className="mt-4 w-full cursor-pointer gap-2 border-dashed text-muted-foreground hover:text-foreground"
                >
                    <Plus className="size-4" />
                    {__('Add Member')}
                </Button>
            </SectionCard>

            {approvalRoute && (
                <SectionCard
                    title={__('Approval Route')}
                    icon={<ShieldCheck className="size-4" />}
                >
                    {routeError ? (
                        <Alert variant="destructive">
                            <TriangleAlert className="size-4" />
                            <AlertTitle>
                                {__('This request cannot be submitted yet')}
                            </AlertTitle>
                            <AlertDescription>{routeError}</AlertDescription>
                        </Alert>
                    ) : (
                        <>
                            <ol className="grid gap-5 sm:grid-cols-2">
                                {approvalRoute.level1 && (
                                    <RouteStep
                                        level={1}
                                        title={__('Your Supervisor')}
                                        approver={approvalRoute.level1}
                                        note={
                                            approvalRoute.level1Automatic
                                                ? __(
                                                      'Approved automatically: holds overtime approval authority',
                                                  )
                                                : undefined
                                        }
                                    />
                                )}
                                {approvalRoute.level2 && (
                                    <RouteStep
                                        level={2}
                                        title={__('Final Approver')}
                                        approver={approvalRoute.level2}
                                    />
                                )}
                            </ol>
                            <p className="mt-4 text-xs text-muted-foreground">
                                {approvalRoute.level2
                                    ? __(
                                          'The request is approved once the final approver approves it.',
                                      )
                                    : __(
                                          'Your supervisor is the only approver of this request.',
                                      )}
                            </p>
                        </>
                    )}
                </SectionCard>
            )}

            <div className="flex flex-col-reverse gap-3 rounded-lg border bg-card px-6 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                    <span className="text-destructive">*</span>{' '}
                    {__('Required field')}
                </p>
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
            </div>
        </form>
    );
}

import { Head, Link, useForm } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CalendarPlus,
    Lock,
    Paperclip,
    Save,
    Send,
} from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useMemo } from 'react';
import PersonalLeaveRequestController from '@/actions/App/Http/Controllers/PersonalLeaveRequestController';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/management-ui';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import {
    countLeaveDays,
    lastDayOfMonths,
} from '@/pages/personal-leave-requests/components/leave-days';
import type { AccountEmployee } from '@/types/account';
import type {
    ClosedDay,
    LeaveFormEmployee,
    LeaveQuota,
    LeaveQuotaUnit,
    LeaveType,
} from '@/types/leave';

/** A request being changed: a draft, or one no approver has acted on yet. */
export type EditableLeaveRequest = {
    id: string;
    status: 'draft' | 'pending';
    leave_type_id: number;
    start_date: string;
    end_date: string;
    reason: string | null;
    address_leave: string | null;
    contact_leave: string | null;
    approver_level_2_id: string | null;
    attachment: string | null;
};

export type LeaveRequestFormProps = {
    employee: LeaveFormEmployee;
    leaveTypes: LeaveType[];
    /** The employee's quota of each leave type this year, by leave type id. */
    quotas: Record<number, LeaveQuota>;
    year: number;
    holidays: ClosedDay[];
    /** The direct supervisor, who always approves first; null when not set. */
    supervisor: { id: string; name: string; emp_number: string } | null;
    approvers: AccountEmployee[];
};

type FormChrome = {
    title: string;
    description: string;
    backHref: NonNullable<InertiaLinkProps['href']>;
    backLabel: string;
    /** The request being changed; leave out for a new one. */
    leaveRequest?: EditableLeaveRequest;
};

function formatQuota(count: number, unit: LeaveQuotaUnit): string {
    return unit === 'MONTHS'
        ? __(':count months', { count })
        : __(':count days', { count });
}

function formatDate(date: string): string {
    return formatAttendanceDate(date, { dateStyle: 'medium' });
}

function serviceLabel(service: LeaveFormEmployee['service']): string | null {
    if (!service) {
        return null;
    }

    return __(':years years :months months', {
        years: service.years,
        months: service.months,
    });
}

/** A numbered section of the form. */
function FormStep({
    step,
    title,
    description,
    children,
}: {
    step: number;
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <section className="rounded-xl border bg-card shadow-xs">
            <header className="flex items-start gap-3 border-b px-5 py-4">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {step}
                </span>
                <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-foreground">
                        {title}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                        {description}
                    </p>
                </div>
            </header>
            <div className="space-y-5 p-5">{children}</div>
        </section>
    );
}

function InfoItem({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="min-w-0 space-y-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="text-sm font-medium text-foreground">
                {children ?? <span className="text-muted-foreground">—</span>}
            </dd>
        </div>
    );
}

function SummaryRow({
    label,
    children,
    emphasis = false,
}: {
    label: string;
    children: ReactNode;
    emphasis?: boolean;
}) {
    return (
        <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="text-muted-foreground">{label}</span>
            <span
                className={cn(
                    'text-right tabular-nums',
                    emphasis
                        ? 'font-semibold text-foreground'
                        : 'text-foreground',
                )}
            >
                {children}
            </span>
        </div>
    );
}

/**
 * The leave request form, for a new request or for changing one. A new
 * request or a draft can be saved as a draft or submitted; a submitted one
 * can only be saved again (the server keeps it awaiting approval).
 */
export function LeaveRequestForm({
    employee,
    leaveTypes,
    quotas,
    year,
    holidays,
    supervisor,
    approvers,
    title,
    description,
    backHref,
    backLabel,
    leaveRequest,
}: LeaveRequestFormProps & FormChrome) {
    const getInitials = useInitials();
    const canDraft = !leaveRequest || leaveRequest.status === 'draft';
    const { data, setData, post, transform, processing, errors } = useForm<{
        leave_type_id: string;
        start_date: string;
        end_date: string;
        reason: string;
        address_leave: string;
        contact_leave: string;
        approver_level_2_id: string;
        attachment: File | null;
    }>({
        leave_type_id: leaveRequest ? String(leaveRequest.leave_type_id) : '',
        start_date: leaveRequest?.start_date ?? '',
        end_date: leaveRequest?.end_date ?? '',
        reason: leaveRequest?.reason ?? '',
        address_leave: leaveRequest?.address_leave ?? '',
        contact_leave: leaveRequest?.contact_leave ?? '',
        approver_level_2_id: leaveRequest?.approver_level_2_id ?? '',
        attachment: null,
    });
    const currentAttachment =
        leaveRequest &&
        String(leaveRequest.leave_type_id) === data.leave_type_id
            ? leaveRequest.attachment
            : null;
    const formErrors = errors as Partial<Record<string, string>>;

    const leaveType = leaveTypes.find(
        (type) => String(type.id) === data.leave_type_id,
    );
    const quota = leaveType ? quotas[leaveType.id] : undefined;
    const unit = leaveType?.unit_quota ?? 'DAYS';

    const dayCount = useMemo(
        () => countLeaveDays(data.start_date, data.end_date, unit, holidays),
        [data.start_date, data.end_date, unit, holidays],
    );

    const lastAllowedDay =
        quota?.limited && quota.max_months && data.start_date
            ? lastDayOfMonths(data.start_date, quota.max_months)
            : null;
    const remainingAfter =
        quota?.available !== null && quota?.available !== undefined && dayCount
            ? quota.available - dayCount.total
            : null;
    const exceedsQuota =
        (remainingAfter !== null && remainingAfter < 0) ||
        (lastAllowedDay !== null &&
            data.end_date !== '' &&
            data.end_date > lastAllowedDay);
    const takesNoDay = dayCount !== null && dayCount.total < 1;

    const isComplete =
        leaveType !== undefined &&
        dayCount !== null &&
        data.reason.trim() !== '' &&
        data.address_leave.trim() !== '' &&
        data.contact_leave.trim() !== '' &&
        data.approver_level_2_id !== '' &&
        (!leaveType.requires_attachment ||
            data.attachment !== null ||
            currentAttachment !== null);
    const canSubmit =
        isComplete &&
        supervisor !== null &&
        !exceedsQuota &&
        !takesNoDay &&
        !processing;
    const canSaveDraft =
        canDraft && leaveType !== undefined && dayCount !== null && !processing;

    function chooseLeaveType(value: string): void {
        setData((current) => ({
            ...current,
            leave_type_id: value,
            attachment: null,
        }));
    }

    function send(action: 'draft' | 'submit'): void {
        transform((current) => ({
            ...current,
            action,
            // Files cannot be sent with PUT, so an update is a POST that says it is one.
            ...(leaveRequest ? { _method: 'put' } : {}),
        }));
        post(
            leaveRequest
                ? PersonalLeaveRequestController.update.url(leaveRequest.id)
                : PersonalLeaveRequestController.store.url(),
            { preserveScroll: true },
        );
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        if (canSubmit) {
            send('submit');
        }
    }

    return (
        <>
            <Head title={title} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <PageHeader
                    icon={<CalendarPlus />}
                    title={title}
                    description={description}
                >
                    <Link
                        href={backHref}
                        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {backLabel}
                    </Link>
                </PageHeader>

                <section
                    aria-label={__('Employee')}
                    className="rounded-xl border bg-card p-5 shadow-xs"
                >
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                        <div className="flex items-center gap-3 sm:w-64 sm:shrink-0">
                            <Avatar className="size-12">
                                <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                                    {getInitials(employee.name)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                                <p className="truncate font-semibold text-foreground">
                                    {employee.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {__('NIP')}{' '}
                                    <span className="font-mono tabular-nums">
                                        {employee.emp_number}
                                    </span>
                                </p>
                            </div>
                        </div>
                        <dl className="grid flex-1 gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5 lg:grid-cols-4">
                            <InfoItem label={__('Position')}>
                                {employee.positions.length > 0
                                    ? employee.positions.join(', ')
                                    : null}
                            </InfoItem>
                            <InfoItem label={__('Organization')}>
                                {employee.organization}
                            </InfoItem>
                            <InfoItem label={__('Rank')}>
                                {employee.rank}
                            </InfoItem>
                            <InfoItem label={__('Work Period')}>
                                {serviceLabel(employee.service) && (
                                    <>
                                        {serviceLabel(employee.service)}
                                        {employee.join_date && (
                                            <span className="block text-xs font-normal text-muted-foreground">
                                                {__('since :date', {
                                                    date: formatDate(
                                                        employee.join_date,
                                                    ),
                                                })}
                                            </span>
                                        )}
                                    </>
                                )}
                            </InfoItem>
                        </dl>
                    </div>
                </section>

                <form
                    onSubmit={handleSubmit}
                    className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
                >
                    <div className="space-y-6">
                        <FormStep
                            step={1}
                            title={__('Leave Type')}
                            description={__(
                                'What kind of leave you are requesting.',
                            )}
                        >
                            <div className="grid gap-2">
                                <Label htmlFor="leave-type">
                                    {__('Leave Type')}
                                </Label>
                                <Select
                                    value={data.leave_type_id}
                                    onValueChange={chooseLeaveType}
                                >
                                    <SelectTrigger id="leave-type">
                                        <SelectValue
                                            placeholder={__(
                                                'Select leave type',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {leaveTypes.map((type) => (
                                            <SelectItem
                                                key={type.id}
                                                value={String(type.id)}
                                            >
                                                <span className="font-mono text-xs text-muted-foreground">
                                                    {type.code}
                                                </span>
                                                {type.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.leave_type_id} />
                            </div>

                            {leaveType && (
                                <div className="space-y-3 rounded-lg bg-muted/40 p-4">
                                    {leaveType.description && (
                                        <p className="text-sm text-muted-foreground">
                                            {leaveType.description}
                                        </p>
                                    )}
                                    <div className="flex flex-wrap gap-2">
                                        <Badge variant="outline">
                                            {leaveType.unit_quota === 'MONTHS'
                                                ? __('Counted in months')
                                                : __('Counted in working days')}
                                        </Badge>
                                        {leaveType.requires_attachment && (
                                            <Badge
                                                variant="outline"
                                                className="gap-1.5"
                                            >
                                                <Paperclip className="size-3" />
                                                {__(
                                                    'Supporting document required',
                                                )}
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                            )}
                        </FormStep>

                        <FormStep
                            step={2}
                            title={__('Leave Period')}
                            description={__(
                                'Weekends, holidays and cuti bersama are not counted for leave in working days.',
                            )}
                        >
                            <div className="grid gap-5 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="leave-start">
                                        {__('Start Date')}
                                    </Label>
                                    <Input
                                        id="leave-start"
                                        type="date"
                                        value={data.start_date}
                                        onChange={(e) =>
                                            setData(
                                                'start_date',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError message={errors.start_date} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="leave-end">
                                        {__('End Date')}
                                    </Label>
                                    <Input
                                        id="leave-end"
                                        type="date"
                                        value={data.end_date}
                                        min={data.start_date || undefined}
                                        max={lastAllowedDay ?? undefined}
                                        onChange={(e) =>
                                            setData('end_date', e.target.value)
                                        }
                                        required
                                    />
                                    {lastAllowedDay && (
                                        <p className="text-xs text-muted-foreground">
                                            {__('At the latest :date', {
                                                date: formatDate(
                                                    lastAllowedDay,
                                                ),
                                            })}
                                        </p>
                                    )}
                                    <InputError message={errors.end_date} />
                                </div>
                            </div>

                            {dayCount && (
                                <div className="rounded-lg border bg-muted/30 p-4">
                                    <p className="text-sm text-foreground">
                                        <span className="text-2xl font-semibold tabular-nums">
                                            {dayCount.total}
                                        </span>{' '}
                                        {unit === 'MONTHS'
                                            ? __('calendar days')
                                            : __('working days')}
                                    </p>
                                    {unit === 'DAYS' &&
                                        dayCount.calendarDays !==
                                            dayCount.total && (
                                            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                                                <li>
                                                    {__(
                                                        ':count calendar days in total',
                                                        {
                                                            count: dayCount.calendarDays,
                                                        },
                                                    )}
                                                </li>
                                                {dayCount.weekendDays > 0 && (
                                                    <li>
                                                        {__(
                                                            '− :count weekend days',
                                                            {
                                                                count: dayCount.weekendDays,
                                                            },
                                                        )}
                                                    </li>
                                                )}
                                                {dayCount.holidays.map(
                                                    (day) => (
                                                        <li key={day.date}>
                                                            {__(
                                                                '− :date, holiday: :name',
                                                                {
                                                                    date: formatDate(
                                                                        day.date,
                                                                    ),
                                                                    name: day.name,
                                                                },
                                                            )}
                                                        </li>
                                                    ),
                                                )}
                                                {dayCount.collectiveLeave.map(
                                                    (day) => (
                                                        <li key={day.date}>
                                                            {__(
                                                                '− :date, cuti bersama: :name',
                                                                {
                                                                    date: formatDate(
                                                                        day.date,
                                                                    ),
                                                                    name: day.name,
                                                                },
                                                            )}
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                        )}
                                    {takesNoDay && (
                                        <p className="mt-2 text-xs text-destructive">
                                            {__(
                                                'The chosen dates fall only on weekends, holidays or cuti bersama.',
                                            )}
                                        </p>
                                    )}
                                </div>
                            )}
                        </FormStep>

                        <FormStep
                            step={3}
                            title={__('Details')}
                            description={__(
                                'Why you need the leave and how to reach you during it.',
                            )}
                        >
                            <div className="grid gap-2">
                                <Label htmlFor="leave-reason">
                                    {__('Reason')}
                                </Label>
                                <Textarea
                                    id="leave-reason"
                                    rows={3}
                                    value={data.reason}
                                    onChange={(e) =>
                                        setData('reason', e.target.value)
                                    }
                                    maxLength={2000}
                                    required
                                />
                                <InputError message={errors.reason} />
                            </div>

                            <div className="grid gap-5 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="leave-address">
                                        {__('Address During Leave')}
                                    </Label>
                                    <Input
                                        id="leave-address"
                                        value={data.address_leave}
                                        maxLength={255}
                                        required
                                        onChange={(e) =>
                                            setData(
                                                'address_leave',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={errors.address_leave}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="leave-contact">
                                        {__('Contact Number')}
                                    </Label>
                                    <Input
                                        id="leave-contact"
                                        type="tel"
                                        value={data.contact_leave}
                                        maxLength={50}
                                        required
                                        onChange={(e) =>
                                            setData(
                                                'contact_leave',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={errors.contact_leave}
                                    />
                                </div>
                            </div>

                            {leaveType?.requires_attachment && (
                                <div className="grid gap-2">
                                    <Label htmlFor="leave-attachment">
                                        {__('Supporting Document')}
                                    </Label>
                                    <Input
                                        id="leave-attachment"
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        onChange={(e) =>
                                            setData(
                                                'attachment',
                                                e.target.files?.[0] ?? null,
                                            )
                                        }
                                    />
                                    {currentAttachment && (
                                        <a
                                            href={`/storage/${currentAttachment}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                                        >
                                            <Paperclip className="size-3.5" />
                                            {__(
                                                'Current document attached. Choose a file only to replace it.',
                                            )}
                                        </a>
                                    )}
                                    <p className="text-xs text-muted-foreground">
                                        {__(
                                            'E.g. a doctor’s letter. PDF, JPG or PNG, at most 5 MB.',
                                        )}
                                    </p>
                                    <InputError message={errors.attachment} />
                                </div>
                            )}
                        </FormStep>

                        <FormStep
                            step={4}
                            title={__('Approval')}
                            description={__(
                                'Your request is approved in two levels, in this order.',
                            )}
                        >
                            <div className="grid gap-2">
                                <Label>{__('Level 1 Approver')}</Label>
                                {supervisor ? (
                                    <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2.5">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-foreground">
                                                {supervisor.name}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground tabular-nums">
                                                {supervisor.emp_number}
                                            </p>
                                        </div>
                                        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                                            <Lock className="size-3.5" />
                                            {__('Direct supervisor')}
                                        </span>
                                    </div>
                                ) : (
                                    <Alert variant="destructive">
                                        <AlertTriangle className="size-4" />
                                        <AlertTitle>
                                            {__('No direct supervisor')}
                                        </AlertTitle>
                                        <AlertDescription>
                                            {__(
                                                'Your direct supervisor approves first, but none is set for you. Ask HR to set your supervisor before submitting.',
                                            )}
                                        </AlertDescription>
                                    </Alert>
                                )}
                                <InputError
                                    message={formErrors.approver_level_1_id}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="leave-approver-2">
                                    {__('Level 2 Approver')}
                                </Label>
                                <EmployeeCombobox
                                    id="leave-approver-2"
                                    employees={approvers}
                                    value={data.approver_level_2_id}
                                    onChange={(id) =>
                                        setData('approver_level_2_id', id)
                                    }
                                    placeholder={__('Select level 2 approver')}
                                />
                                <p className="text-xs text-muted-foreground">
                                    {__(
                                        'Usually your supervisor’s superior, who gives the final approval.',
                                    )}
                                </p>
                                <InputError
                                    message={errors.approver_level_2_id}
                                />
                            </div>
                        </FormStep>
                    </div>

                    <aside className="space-y-4 lg:sticky lg:top-6">
                        <section className="rounded-xl border bg-card shadow-xs">
                            <header className="border-b px-5 py-4">
                                <h2 className="text-sm font-semibold text-foreground">
                                    {__('Request Summary')}
                                </h2>
                            </header>
                            <div className="space-y-3 p-5">
                                <SummaryRow label={__('Leave Type')}>
                                    {leaveType?.name ?? '—'}
                                </SummaryRow>
                                <SummaryRow label={__('Period')}>
                                    {data.start_date && data.end_date
                                        ? `${formatDate(data.start_date)} – ${formatDate(data.end_date)}`
                                        : '—'}
                                </SummaryRow>
                                <SummaryRow
                                    label={__('Days Requested')}
                                    emphasis
                                >
                                    {dayCount
                                        ? formatQuota(dayCount.total, 'DAYS')
                                        : '—'}
                                </SummaryRow>

                                {quota && (
                                    <div className="space-y-3 border-t pt-3">
                                        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            {__('Your Quota in :year', {
                                                year,
                                            })}
                                        </p>
                                        {!quota.limited ? (
                                            <p className="text-sm text-muted-foreground">
                                                {__(
                                                    'This leave type has no fixed quota.',
                                                )}
                                            </p>
                                        ) : quota.unit === 'MONTHS' ? (
                                            <SummaryRow
                                                label={__('Longest Leave')}
                                                emphasis
                                            >
                                                {formatQuota(
                                                    quota.max_months ?? 0,
                                                    'MONTHS',
                                                )}
                                            </SummaryRow>
                                        ) : (
                                            <>
                                                <SummaryRow
                                                    label={__('Entitlement')}
                                                >
                                                    {formatQuota(
                                                        quota.entitlement,
                                                        'DAYS',
                                                    )}
                                                </SummaryRow>
                                                {quota.rollover > 0 && (
                                                    <p className="-mt-2 text-right text-xs text-muted-foreground">
                                                        {__(
                                                            'incl. :count days carried over',
                                                            {
                                                                count: quota.rollover,
                                                            },
                                                        )}
                                                    </p>
                                                )}
                                                <SummaryRow
                                                    label={__(
                                                        'Used or Pending',
                                                    )}
                                                >
                                                    {formatQuota(
                                                        quota.used,
                                                        'DAYS',
                                                    )}
                                                </SummaryRow>
                                                <SummaryRow
                                                    label={__('Available')}
                                                    emphasis
                                                >
                                                    {formatQuota(
                                                        quota.available ?? 0,
                                                        'DAYS',
                                                    )}
                                                </SummaryRow>
                                                <div
                                                    className="h-2 overflow-hidden rounded-full bg-muted"
                                                    role="presentation"
                                                >
                                                    <div
                                                        className={cn(
                                                            'h-full rounded-full transition-all',
                                                            exceedsQuota
                                                                ? 'bg-destructive'
                                                                : 'bg-primary',
                                                        )}
                                                        style={{
                                                            width: `${Math.min(
                                                                100,
                                                                quota.entitlement >
                                                                    0
                                                                    ? ((quota.used +
                                                                          (dayCount?.total ??
                                                                              0)) /
                                                                          quota.entitlement) *
                                                                          100
                                                                    : 0,
                                                            )}%`,
                                                        }}
                                                    />
                                                </div>
                                                {remainingAfter !== null && (
                                                    <SummaryRow
                                                        label={__(
                                                            'Left After This Request',
                                                        )}
                                                    >
                                                        <span
                                                            className={cn(
                                                                remainingAfter <
                                                                    0 &&
                                                                    'font-semibold text-destructive',
                                                            )}
                                                        >
                                                            {formatQuota(
                                                                remainingAfter,
                                                                'DAYS',
                                                            )}
                                                        </span>
                                                    </SummaryRow>
                                                )}
                                            </>
                                        )}
                                        {exceedsQuota && (
                                            <p className="text-xs text-destructive">
                                                {quota.unit === 'MONTHS'
                                                    ? __(
                                                          'The leave runs past the longest period allowed.',
                                                      )
                                                    : __(
                                                          'The request takes more days than your quota has left.',
                                                      )}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                            <footer className="flex flex-col gap-2 border-t px-5 py-4">
                                <Button
                                    type="submit"
                                    disabled={!canSubmit}
                                    className="w-full cursor-pointer gap-2"
                                >
                                    <Send className="size-4" />
                                    {canDraft
                                        ? __('Submit Request')
                                        : __('Save Changes')}
                                </Button>
                                {canDraft && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={!canSaveDraft}
                                        onClick={() => send('draft')}
                                        className="w-full cursor-pointer gap-2"
                                    >
                                        <Save className="size-4" />
                                        {__('Save as Draft')}
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    asChild
                                    className="w-full"
                                >
                                    <Link href={backHref}>{__('Cancel')}</Link>
                                </Button>
                                {canDraft && (
                                    <p className="text-center text-xs text-muted-foreground">
                                        {__(
                                            'A draft is only visible to you and is not sent for approval.',
                                        )}
                                    </p>
                                )}
                                {leaveRequest?.status === 'pending' && (
                                    <p className="text-center text-xs text-muted-foreground">
                                        {__(
                                            'You can change the request until your direct supervisor acts on it.',
                                        )}
                                    </p>
                                )}
                            </footer>
                        </section>
                    </aside>
                </form>
            </div>
        </>
    );
}

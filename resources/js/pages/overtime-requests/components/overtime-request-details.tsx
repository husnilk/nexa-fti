import {
    CalendarClock,
    ClipboardList,
    ListChecks,
    MoonStar,
    Users,
    Zap,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { SectionCard } from '@/components/management-ui';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useInitials } from '@/hooks/use-initials';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import {
    dateOf,
    formatAttendanceDate,
    timeOf,
} from '@/pages/employee-attendances/components/attendance-utils';
import type { OvertimeRequest, OvertimeRequestMember } from '@/types';

const dateTimeFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
});

/** Format a timestamp as a medium date and short time in the current locale. */
export function formatDateTime(value: string | number): string {
    // Unix timestamps arrive in seconds.
    return dateTimeFormatter.format(
        new Date(typeof value === 'number' ? value * 1000 : value),
    );
}

/** A number of hours, e.g. "2.5 h", or a dash when there is none. */
export function formatHours(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') {
        return '—';
    }

    return __(':count h', {
        count: Number(value).toLocaleString(intlLocale()),
    });
}

/** One labelled value in the submission information card. */
function InfoItem({
    label,
    children,
    className,
}: {
    label: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('min-w-0', className)}>
            <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="mt-1 text-sm text-foreground">{children}</dd>
        </div>
    );
}

/** A small labelled figure inside a member card, e.g. "Planned 4 h". */
function HoursChip({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-md bg-muted/60 px-2.5 py-1.5">
            <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </p>
            <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                {value}
            </p>
        </div>
    );
}

/** A team member as a compact card: who, what they do and their hours. */
function MemberCard({
    member,
    isCurrent,
}: {
    member: OvertimeRequestMember;
    isCurrent: boolean;
}) {
    const getInitials = useInitials();
    const hasReported =
        member.actual_hours !== null && member.actual_hours !== undefined;

    return (
        <article
            className={cn(
                'flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4',
                isCurrent && 'border-primary/40 bg-primary/5',
            )}
        >
            <header className="flex items-center gap-3">
                <Avatar className="size-9">
                    <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                        {getInitials(member.employee?.name ?? '')}
                    </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-medium text-foreground">
                        <span className="truncate">
                            {member.employee?.name ?? '—'}
                        </span>
                        {isCurrent && (
                            <Badge
                                variant="secondary"
                                className="shrink-0 font-normal"
                            >
                                {__('You')}
                            </Badge>
                        )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                        {member.role || __('No role')}
                    </p>
                </div>
            </header>

            {member.job_desc && (
                <p className="text-sm leading-snug break-words text-muted-foreground">
                    {member.job_desc}
                </p>
            )}

            <div className="mt-auto grid grid-cols-2 gap-2">
                <HoursChip
                    label={__('Planned')}
                    value={formatHours(member.planned_hours)}
                />
                <HoursChip
                    label={__('Actual')}
                    value={formatHours(member.actual_hours)}
                />
            </div>

            {hasReported && (
                <div className="space-y-1 border-t pt-3 text-xs">
                    {member.actual_start_time && (
                        <p className="font-mono text-muted-foreground tabular-nums">
                            {timeOf(member.actual_start_time)}
                            {' – '}
                            {timeOf(member.actual_end_time) || '…'}
                        </p>
                    )}
                    {member.activity && (
                        <p className="break-words text-foreground">
                            <span className="font-medium">
                                {__('Activity')}:
                            </span>{' '}
                            {member.activity}
                        </p>
                    )}
                    {member.outcome && (
                        <p className="break-words text-foreground">
                            <span className="font-medium">
                                {__('Outcome')}:
                            </span>{' '}
                            {member.outcome}
                        </p>
                    )}
                </div>
            )}
        </article>
    );
}

/**
 * The body of an overtime request's detail page: the submission information
 * (who asked and when), the overtime details (schedule and description) and
 * the team members as compact cards, beside the approval route.
 */
export function OvertimeRequestDetails({
    overtimeRequest,
    currentEmployeeId,
}: {
    overtimeRequest: OvertimeRequest;
    /** Marks this employee's card in the team with "You". */
    currentEmployeeId?: string;
}) {
    const members = overtimeRequest.members ?? [];
    const logs = overtimeRequest.approval_logs ?? [];
    /** The level waiting for a decision now, if the request is still pending. */
    const currentLogId =
        overtimeRequest.status === 'pending'
            ? logs.find((log) => log.status === 'pending')?.id
            : undefined;
    const plannedTotal = members.reduce(
        (sum, member) => sum + Number(member.planned_hours || 0),
        0,
    );
    const endsNextDay =
        !!overtimeRequest.planned_end_time &&
        dateOf(overtimeRequest.planned_end_time) >
            dateOf(overtimeRequest.planned_start_time);

    return (
        <div className="grid items-start gap-6 lg:grid-cols-3">
            <div className="min-w-0 space-y-6 lg:col-span-2">
                <SectionCard
                    title={__('Submission Information')}
                    icon={<ClipboardList className="size-4" />}
                >
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
                        <InfoItem label={__('Request Number')}>
                            <span className="font-mono">
                                {overtimeRequest.request_number}
                            </span>
                        </InfoItem>
                        <InfoItem label={__('Requested By')}>
                            {overtimeRequest.requester?.name ?? '—'}
                        </InfoItem>
                        <InfoItem label={__('Submitted At')}>
                            <span className="tabular-nums">
                                {overtimeRequest.submitted_at
                                    ? formatDateTime(
                                          overtimeRequest.submitted_at,
                                      )
                                    : '—'}
                            </span>
                        </InfoItem>
                    </dl>
                </SectionCard>

                <SectionCard
                    title={__('Overtime Details')}
                    icon={<CalendarClock className="size-4" />}
                >
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
                        <InfoItem label={__('Overtime Date')}>
                            {formatAttendanceDate(
                                overtimeRequest.request_date,
                                { dateStyle: 'full' },
                            )}
                        </InfoItem>
                        <InfoItem label={__('Planned Time')}>
                            <span className="font-mono tabular-nums">
                                {timeOf(overtimeRequest.planned_start_time) ||
                                    '—'}
                                {' – '}
                                {timeOf(overtimeRequest.planned_end_time) ||
                                    '—'}
                            </span>
                            {endsNextDay && (
                                <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                                    <MoonStar className="size-3" />
                                    {__('next day')}
                                </span>
                            )}
                        </InfoItem>
                        <InfoItem label={__('Planned Hours')}>
                            <span className="font-semibold tabular-nums">
                                {formatHours(plannedTotal)}
                            </span>
                            <span className="text-muted-foreground">
                                {' · '}
                                {__(':count members', {
                                    count: members.length,
                                })}
                            </span>
                        </InfoItem>
                        <InfoItem
                            label={__('Description')}
                            className="col-span-2 border-t pt-5 sm:col-span-3"
                        >
                            <p className="leading-relaxed whitespace-pre-line">
                                {overtimeRequest.description || '—'}
                            </p>
                        </InfoItem>
                    </dl>
                </SectionCard>

                <SectionCard
                    title={__('Team Members')}
                    icon={<Users className="size-4" />}
                    action={
                        <span className="rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
                            {members.length}
                        </span>
                    }
                >
                    {members.length === 0 ? (
                        <p className="py-2 text-center text-sm text-muted-foreground">
                            {__('No members assigned.')}
                        </p>
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {members.map((member) => (
                                <MemberCard
                                    key={member.id}
                                    member={member}
                                    isCurrent={
                                        currentEmployeeId !== undefined &&
                                        member.employee_id === currentEmployeeId
                                    }
                                />
                            ))}
                        </div>
                    )}
                </SectionCard>
            </div>

            <SectionCard
                title={__('Approval Route')}
                icon={<ListChecks className="size-4" />}
                flush
            >
                {logs.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No approval actions yet.')}
                    </p>
                ) : (
                    <ol className="divide-y">
                        {logs.map((log) => {
                            const isCurrent = log.id === currentLogId;
                            const notReached =
                                log.status === 'pending' && !isCurrent;

                            return (
                                <li
                                    key={log.id}
                                    className={cn(
                                        'space-y-1.5 px-6 py-4',
                                        isCurrent &&
                                            'bg-amber-50/60 dark:bg-amber-950/20',
                                    )}
                                >
                                    <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                                        {log.level === 1
                                            ? __('Level 1 · Supervisor')
                                            : __('Level 2 · Final Approver')}
                                    </p>
                                    <div className="flex items-start justify-between gap-3">
                                        <p className="min-w-0 truncate font-medium text-foreground">
                                            {log.approver?.name ?? '—'}
                                        </p>
                                        {notReached ? (
                                            <span className="shrink-0 text-xs text-muted-foreground">
                                                {overtimeRequest.status ===
                                                'pending'
                                                    ? __('Next')
                                                    : __('Not reached')}
                                            </span>
                                        ) : (
                                            <RequestStatusBadge
                                                status={log.status}
                                            />
                                        )}
                                    </div>
                                    {log.is_automatic && (
                                        <Badge
                                            variant="secondary"
                                            className="gap-1 font-normal"
                                        >
                                            <Zap className="size-3" />
                                            {__('Approved automatically')}
                                        </Badge>
                                    )}
                                    {log.action_date && (
                                        <p className="text-xs text-muted-foreground tabular-nums">
                                            {formatDateTime(log.action_date)}
                                        </p>
                                    )}
                                    {log.notes && !log.is_automatic && (
                                        <p className="rounded-md bg-muted/50 px-3 py-2 text-sm text-foreground">
                                            {log.notes}
                                        </p>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                )}
            </SectionCard>
        </div>
    );
}

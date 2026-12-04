import { CalendarDays, ListChecks, NotebookText, Users } from 'lucide-react';
import {
    Metric,
    SectionCard,
    tableHeadRowClass,
} from '@/components/management-ui';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useInitials } from '@/hooks/use-initials';
import { __, intlLocale } from '@/lib/i18n';
import {
    formatAttendanceDate,
    timeOf,
} from '@/pages/employee-attendances/components/attendance-utils';
import type { OvertimeRequest } from '@/types';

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

/**
 * The body of an overtime request's detail page: its schedule, the team
 * members with what they planned and reported, the description and the
 * approval log.
 */
export function OvertimeRequestDetails({
    overtimeRequest,
    currentEmployeeId,
}: {
    overtimeRequest: OvertimeRequest;
    /** Marks this employee's row in the team with "You". */
    currentEmployeeId?: string;
}) {
    const getInitials = useInitials();

    const members = overtimeRequest.members ?? [];
    const logs = overtimeRequest.approval_logs ?? [];
    const plannedTotal = members.reduce(
        (sum, member) => sum + Number(member.planned_hours || 0),
        0,
    );

    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <div className="min-w-0 space-y-6 lg:col-span-2">
                <SectionCard
                    title={__('Schedule')}
                    icon={<CalendarDays className="size-4" />}
                    flush
                >
                    <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                        <Metric
                            label={__('Request Date')}
                            value={formatAttendanceDate(
                                overtimeRequest.request_date,
                            )}
                        />
                        <Metric
                            label={__('Planned Start')}
                            value={
                                timeOf(overtimeRequest.planned_start_time) ||
                                '—'
                            }
                        />
                        <Metric
                            label={__('Planned End')}
                            value={
                                timeOf(overtimeRequest.planned_end_time) || '—'
                            }
                        />
                        <Metric
                            label={__('Planned Hours')}
                            value={formatHours(plannedTotal)}
                        />
                    </div>
                </SectionCard>

                <SectionCard
                    title={__('Team Members')}
                    icon={<Users className="size-4" />}
                    action={
                        <span className="rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
                            {members.length}
                        </span>
                    }
                    flush
                >
                    {members.length === 0 ? (
                        <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                            {__('No members assigned.')}
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[640px] border-collapse text-left">
                                <thead>
                                    <tr className={tableHeadRowClass}>
                                        <th className="px-6 py-3">
                                            {__('Employee')}
                                        </th>
                                        <th className="px-6 py-3">
                                            {__('Role')}
                                        </th>
                                        <th className="px-6 py-3 text-right">
                                            {__('Planned')}
                                        </th>
                                        <th className="px-6 py-3 text-right">
                                            {__('Actual')}
                                        </th>
                                        <th className="px-6 py-3">
                                            {__('Activity')}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-sm">
                                    {members.map((member) => (
                                        <tr key={member.id}>
                                            <td className="px-6 py-3">
                                                <div className="flex items-center gap-3">
                                                    <Avatar className="size-8">
                                                        <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                            {getInitials(
                                                                member.employee
                                                                    ?.name ??
                                                                    '',
                                                            )}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div className="min-w-0">
                                                        <p className="flex items-center gap-2 truncate font-medium text-foreground">
                                                            {
                                                                member.employee
                                                                    ?.name
                                                            }
                                                            {currentEmployeeId !==
                                                                undefined &&
                                                                member.employee_id ===
                                                                    currentEmployeeId && (
                                                                    <Badge
                                                                        variant="secondary"
                                                                        className="font-normal"
                                                                    >
                                                                        {__(
                                                                            'You',
                                                                        )}
                                                                    </Badge>
                                                                )}
                                                        </p>
                                                        {member.job_desc && (
                                                            <p className="truncate text-xs text-muted-foreground">
                                                                {
                                                                    member.job_desc
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-3 text-muted-foreground">
                                                {member.role || '—'}
                                            </td>
                                            <td className="px-6 py-3 text-right font-mono text-foreground tabular-nums">
                                                {formatHours(
                                                    member.planned_hours,
                                                )}
                                            </td>
                                            <td className="px-6 py-3 text-right whitespace-nowrap">
                                                <p className="font-mono text-foreground tabular-nums">
                                                    {formatHours(
                                                        member.actual_hours,
                                                    )}
                                                </p>
                                                {member.actual_start_time && (
                                                    <p className="font-mono text-xs text-muted-foreground tabular-nums">
                                                        {timeOf(
                                                            member.actual_start_time,
                                                        )}
                                                        {' – '}
                                                        {timeOf(
                                                            member.actual_end_time,
                                                        ) || '…'}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="max-w-56 px-6 py-3">
                                                <p
                                                    className="truncate text-muted-foreground"
                                                    title={
                                                        member.activity ?? ''
                                                    }
                                                >
                                                    {member.activity || '—'}
                                                </p>
                                                {member.outcome && (
                                                    <p
                                                        className="truncate text-xs text-muted-foreground"
                                                        title={member.outcome}
                                                    >
                                                        {member.outcome}
                                                    </p>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </SectionCard>

                {overtimeRequest.description && (
                    <SectionCard
                        title={__('Description')}
                        icon={<NotebookText className="size-4" />}
                    >
                        <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                            {overtimeRequest.description}
                        </p>
                    </SectionCard>
                )}
            </div>

            <SectionCard
                title={__('Approval Log')}
                icon={<ListChecks className="size-4" />}
                flush
            >
                {logs.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No approval actions yet.')}
                    </p>
                ) : (
                    <ol className="divide-y">
                        {logs.map((log) => (
                            <li key={log.id} className="space-y-1.5 px-6 py-4">
                                <div className="flex items-start justify-between gap-3">
                                    <p className="min-w-0 truncate font-medium text-foreground">
                                        {log.approver?.name ?? '—'}
                                    </p>
                                    <RequestStatusBadge status={log.status} />
                                </div>
                                {log.action_date && (
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {formatDateTime(log.action_date)}
                                    </p>
                                )}
                                {log.notes && (
                                    <p className="rounded-md bg-muted/50 px-3 py-2 text-sm text-foreground">
                                        {log.notes}
                                    </p>
                                )}
                            </li>
                        ))}
                    </ol>
                )}
            </SectionCard>
        </div>
    );
}

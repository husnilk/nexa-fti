import {
    CalendarDays,
    ClipboardList,
    ListChecks,
    MapPin,
    Phone,
} from 'lucide-react';
import { Metric, SectionCard } from '@/components/management-ui';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Badge } from '@/components/ui/badge';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import type { LeaveApproval, LeaveRequest } from '@/types';

const dateTimeFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
});

/** Format a timestamp as a medium date and short time in the current locale. */
export function formatDateTime(value: string): string {
    return dateTimeFormatter.format(new Date(value));
}

/** A request's approvals, lowest level first. */
export function sortedApprovals(leaveRequest: LeaveRequest): LeaveApproval[] {
    return [...(leaveRequest.leave_approvals ?? [])].sort(
        (a, b) => a.level - b.level,
    );
}

/** The approval whose turn it is: the lowest pending level, if the request is still pending. */
export function nextPendingApproval(
    leaveRequest: LeaveRequest,
): LeaveApproval | undefined {
    if (leaveRequest.status !== 'pending') {
        return undefined;
    }

    return sortedApprovals(leaveRequest).find(
        (approval) => approval.status === 'pending',
    );
}

/**
 * The body of a leave request's detail page: its period, reason and contact
 * details, and the approval workflow with the current level highlighted.
 */
export function LeaveRequestDetails({
    leaveRequest,
    currentEmployeeId,
}: {
    leaveRequest: LeaveRequest;
    /** Marks the approval levels assigned to this employee with "You". */
    currentEmployeeId?: string;
}) {
    const approvals = sortedApprovals(leaveRequest);
    const nextApproval = nextPendingApproval(leaveRequest);

    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
                <SectionCard
                    title={__('Leave Period')}
                    icon={<CalendarDays className="size-4" />}
                    flush
                >
                    <div className="grid grid-cols-3 gap-px bg-border">
                        <Metric
                            label={__('Start Date')}
                            value={formatAttendanceDate(
                                leaveRequest.start_date,
                            )}
                        />
                        <Metric
                            label={__('End Date')}
                            value={formatAttendanceDate(leaveRequest.end_date)}
                        />
                        <Metric
                            label={__('Total Days')}
                            value={leaveRequest.total_days}
                        />
                    </div>
                </SectionCard>

                <SectionCard
                    title={__('Reason')}
                    icon={<ClipboardList className="size-4" />}
                >
                    <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                        {leaveRequest.reason || (
                            <span className="text-muted-foreground">
                                {__('No reason provided.')}
                            </span>
                        )}
                    </p>
                    {(leaveRequest.address_leave ||
                        leaveRequest.contact_leave) && (
                        <dl className="mt-6 grid gap-4 border-t pt-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                    <MapPin className="size-3.5" />
                                    {__('Leave Address')}
                                </dt>
                                <dd className="mt-1 text-foreground">
                                    {leaveRequest.address_leave || '—'}
                                </dd>
                            </div>
                            <div>
                                <dt className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                    <Phone className="size-3.5" />
                                    {__('Contact Number')}
                                </dt>
                                <dd className="mt-1 text-foreground">
                                    {leaveRequest.contact_leave || '—'}
                                </dd>
                            </div>
                        </dl>
                    )}
                </SectionCard>
            </div>

            <SectionCard
                title={__('Approval Workflow')}
                icon={<ListChecks className="size-4" />}
                flush
            >
                {approvals.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No approval workflow defined.')}
                    </p>
                ) : (
                    <ol className="divide-y">
                        {approvals.map((approval) => (
                            <li
                                key={approval.id}
                                className={cn(
                                    'space-y-1.5 px-6 py-4',
                                    approval.id === nextApproval?.id &&
                                        'bg-primary/5',
                                )}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            {__('Level :level', {
                                                level: approval.level,
                                            })}
                                        </p>
                                        <p className="flex items-center gap-2 truncate font-medium text-foreground">
                                            {approval.approver?.name ??
                                                __('Assigned Approver')}
                                            {currentEmployeeId !== undefined &&
                                                String(approval.approver_id) ===
                                                    String(
                                                        currentEmployeeId,
                                                    ) && (
                                                    <Badge
                                                        variant="secondary"
                                                        className="font-normal"
                                                    >
                                                        {__('You')}
                                                    </Badge>
                                                )}
                                        </p>
                                    </div>
                                    <RequestStatusBadge
                                        status={approval.status}
                                    />
                                </div>
                                {approval.action_date && (
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {formatDateTime(approval.action_date)}
                                    </p>
                                )}
                                {approval.notes && (
                                    <p className="rounded-md bg-muted/50 px-3 py-2 text-sm text-foreground">
                                        {approval.notes}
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

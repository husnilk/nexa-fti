import { CalendarCheck, CalendarDays, Clock, Sun } from 'lucide-react';
import { SectionCard } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { index as personalLeaveRequestsIndex } from '@/routes/personal-leave-requests';
import { index as personalOvertimeRequestsIndex } from '@/routes/personal-overtime-requests';
import type { DashboardMyDay } from '@/types/dashboard';
import { formatDate, ListLink } from './dashboard-utils';

const attendanceLabels: Record<
    NonNullable<DashboardMyDay['attendance']>['status'],
    string
> = {
    present: 'Present',
    absent: 'Absent',
    leave: 'On Leave',
    overtime: 'Overtime',
    holiday: 'Holiday',
};

/**
 * The signed-in employee's own day: attendance, leave balances, the next approved
 * leave and their open leave and overtime requests.
 */
export function MyDayCard({
    myDay,
    canOpenRequests,
}: {
    myDay: DashboardMyDay;
    canOpenRequests: boolean;
}) {
    const { attendance, leaveBalances, nextLeave } = myDay;

    const requests = [
        {
            label: __('Leave requests awaiting approval'),
            count: myDay.pendingLeaveRequests,
            href: personalLeaveRequestsIndex(),
        },
        {
            label: __('Overtime requests in draft or pending'),
            count: myDay.pendingOvertimeRequests,
            href: personalOvertimeRequestsIndex(),
        },
    ];

    return (
        <SectionCard
            title={__('My Day')}
            icon={<Sun className="size-4" />}
            flush
        >
            <div className="divide-y">
                <div className="flex items-center gap-4 px-6 py-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Clock className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            {__('Attendance Today')}
                        </p>
                        {attendance ? (
                            <p className="mt-0.5 text-sm font-medium text-foreground">
                                {__(attendanceLabels[attendance.status])}
                                {attendance.check_in && (
                                    <span className="font-normal text-muted-foreground tabular-nums">
                                        {' · '}
                                        {attendance.check_in}
                                        {' – '}
                                        {attendance.check_out ?? '…'}
                                    </span>
                                )}
                            </p>
                        ) : (
                            <p className="mt-0.5 text-sm text-muted-foreground">
                                {__('Not recorded yet')}
                            </p>
                        )}
                    </div>
                </div>

                {leaveBalances.length > 0 && (
                    <div className="space-y-3 px-6 py-4">
                        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            {__('Leave Balance')}
                        </p>
                        {leaveBalances.map((balance) => {
                            const usedShare =
                                balance.quota > 0
                                    ? Math.min(
                                          100,
                                          (balance.used / balance.quota) * 100,
                                      )
                                    : 0;

                            return (
                                <div key={balance.id} className="space-y-1.5">
                                    <div className="flex items-baseline justify-between gap-3 text-sm">
                                        <span className="truncate text-foreground">
                                            {balance.leave_type ?? '—'}
                                        </span>
                                        <span className="shrink-0 text-muted-foreground tabular-nums">
                                            <span className="font-semibold text-foreground">
                                                {balance.remaining}
                                            </span>
                                            {' / '}
                                            {balance.quota} {__('days')}
                                        </span>
                                    </div>
                                    <div
                                        className="h-1.5 overflow-hidden rounded-full bg-muted"
                                        role="meter"
                                        aria-valuemin={0}
                                        aria-valuemax={balance.quota}
                                        aria-valuenow={balance.used}
                                        aria-label={__(
                                            ':used of :quota days used',
                                            {
                                                used: balance.used,
                                                quota: balance.quota,
                                            },
                                        )}
                                    >
                                        <div
                                            className="h-full rounded-full bg-primary"
                                            style={{ width: `${usedShare}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {nextLeave && (
                    <div className="flex items-center gap-4 px-6 py-4">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                            <CalendarCheck className="size-4" />
                        </span>
                        <div className="min-w-0">
                            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                {__('Next Leave')}
                            </p>
                            <p className="mt-0.5 truncate text-sm font-medium text-foreground">
                                {nextLeave.leave_type ?? __('Leave')}
                            </p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                                {formatDate(nextLeave.start_date)}
                                {' – '}
                                {formatDate(nextLeave.end_date)}
                                {' · '}
                                {__(':count days', {
                                    count: nextLeave.total_days,
                                })}
                            </p>
                        </div>
                    </div>
                )}

                {requests.map((request) =>
                    canOpenRequests ? (
                        <ListLink key={request.label} href={request.href}>
                            <RequestRow
                                label={request.label}
                                count={request.count}
                            />
                        </ListLink>
                    ) : (
                        <div key={request.label} className="px-6 py-3">
                            <RequestRow
                                label={request.label}
                                count={request.count}
                            />
                        </div>
                    ),
                )}
            </div>
        </SectionCard>
    );
}

function RequestRow({ label, count }: { label: string; count: number }) {
    return (
        <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
                <CalendarDays className="size-4 shrink-0" />
                {label}
            </span>
            <span
                className={cn(
                    'font-mono font-semibold tabular-nums',
                    count > 0 ? 'text-foreground' : 'text-muted-foreground',
                )}
            >
                {count}
            </span>
        </div>
    );
}

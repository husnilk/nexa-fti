import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CalendarDays, Hourglass, Plane } from 'lucide-react';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import {
    formatDateTime,
    LeaveRequestDetails,
    nextPendingApproval,
} from '@/pages/leave-requests/components/leave-request-details';
import { index as personalLeaveIndex } from '@/routes/personal-leave-requests';
import type { LeaveRequest } from '@/types';

type PageProps = {
    leaveRequest: LeaveRequest;
};

export default function PersonalLeaveRequestShow({ leaveRequest }: PageProps) {
    const nextApproval = nextPendingApproval(leaveRequest);

    return (
        <>
            <Head
                title={__('Leave Request - :type', {
                    type: leaveRequest.leave_type?.name ?? '',
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={personalLeaveIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to My Leave Requests')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <Plane className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {leaveRequest.leave_type?.name ??
                                    __('Leave Request')}
                            </h1>
                            <RequestStatusBadge status={leaveRequest.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarDays className="size-3.5" />
                                {formatAttendanceDate(leaveRequest.start_date)}
                                {' – '}
                                {formatAttendanceDate(leaveRequest.end_date)}
                            </span>
                            {leaveRequest.submitted_at && (
                                <span>
                                    {__('Submitted :date', {
                                        date: formatDateTime(
                                            leaveRequest.submitted_at,
                                        ),
                                    })}
                                </span>
                            )}
                            {nextApproval && (
                                <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                                    <Hourglass className="size-3.5" />
                                    {__(
                                        'Awaiting Level :level approval by :name',
                                        {
                                            level: nextApproval.level,
                                            name:
                                                nextApproval.approver?.name ??
                                                __('Assigned Approver'),
                                        },
                                    )}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <LeaveRequestDetails leaveRequest={leaveRequest} />
            </div>
        </>
    );
}

PersonalLeaveRequestShow.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('My Leave Requests'), href: personalLeaveIndex() },
        { title: __('Request Details'), href: '' },
    ],
};

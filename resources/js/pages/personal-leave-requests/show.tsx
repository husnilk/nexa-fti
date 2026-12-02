import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    FileDown,
    Hourglass,
    Pencil,
    Plane,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import {
    formatDateTime,
    LeaveRequestDetails,
    nextPendingApproval,
} from '@/pages/leave-requests/components/leave-request-details';
import { CancelLeaveRequestDialog } from '@/pages/personal-leave-requests/components/cancel-leave-request-dialog';
import {
    edit as personalLeaveEdit,
    index as personalLeaveIndex,
    pdf as personalLeavePdf,
} from '@/routes/personal-leave-requests';
import type { LeaveRequest } from '@/types';

type PageProps = {
    leaveRequest: LeaveRequest;
    can: { edit: boolean; cancel: boolean };
};

export default function PersonalLeaveRequestShow({
    leaveRequest,
    can,
}: PageProps) {
    const nextApproval = nextPendingApproval(leaveRequest);
    const [cancelling, setCancelling] = useState(false);
    const isDraft = leaveRequest.status === 'draft';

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
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                        <Plane className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-xs font-medium tracking-wide text-primary uppercase">
                            {__('Leave Type')}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-3xl font-semibold tracking-tight">
                                {leaveRequest.leave_type?.name ??
                                    __('Leave Request')}
                            </h1>
                            {leaveRequest.leave_type?.code && (
                                <Badge
                                    variant="outline"
                                    className="border-primary/30 font-mono text-primary"
                                >
                                    {leaveRequest.leave_type.code}
                                </Badge>
                            )}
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
                            {isDraft && (
                                <span>
                                    {__('Draft: not yet sent for approval.')}
                                </span>
                            )}
                            {nextApproval && !isDraft && (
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
                    <div className="flex shrink-0 flex-wrap gap-2">
                        <Button variant="outline" asChild className="gap-2">
                            <a href={personalLeavePdf.url(leaveRequest.id)}>
                                <FileDown className="size-4" />
                                {__('Download PDF')}
                            </a>
                        </Button>
                        {can.edit && (
                            <Button asChild className="gap-2">
                                <Link href={personalLeaveEdit(leaveRequest.id)}>
                                    <Pencil className="size-4" />
                                    {isDraft
                                        ? __('Continue Draft')
                                        : __('Edit Request')}
                                </Link>
                            </Button>
                        )}
                        {can.cancel && (
                            <Button
                                variant="outline"
                                onClick={() => setCancelling(true)}
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <XCircle className="size-4" />
                                {__('Cancel Request')}
                            </Button>
                        )}
                    </div>
                </div>

                <LeaveRequestDetails
                    leaveRequest={leaveRequest}
                    showLeaveType={false}
                />
            </div>

            <CancelLeaveRequestDialog
                leaveRequestId={cancelling ? leaveRequest.id : null}
                isDraft={isDraft}
                onClose={() => setCancelling(false)}
            />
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

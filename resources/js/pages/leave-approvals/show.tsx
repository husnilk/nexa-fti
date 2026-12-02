import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarClock,
    CalendarCog,
    CircleCheck,
    CircleX,
    Hash,
    Hourglass,
} from 'lucide-react';
import { useState } from 'react';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import {
    isMyTurn,
    myApproval,
} from '@/pages/leave-approvals/components/approval-utils';
import type { LeaveDecision } from '@/pages/leave-approvals/components/leave-decision-dialog';
import { LeaveDecisionDialog } from '@/pages/leave-approvals/components/leave-decision-dialog';
import {
    formatDateTime,
    LeaveRequestDetails,
    nextPendingApproval,
} from '@/pages/leave-requests/components/leave-request-details';
import { index as leaveApprovalsIndex } from '@/routes/leave-approvals';
import type { LeaveRequest } from '@/types';

type PageProps = {
    leaveRequest: LeaveRequest;
    currentEmployeeId: string;
};

export default function LeaveApprovalShow({
    leaveRequest,
    currentEmployeeId,
}: PageProps) {
    const getInitials = useInitials();

    const [decision, setDecision] = useState<LeaveDecision | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);

    const employee = leaveRequest.employee;
    const nextApproval = nextPendingApproval(leaveRequest);
    const myTurn = isMyTurn(leaveRequest, currentEmployeeId);
    const mine = myApproval(leaveRequest, currentEmployeeId);

    function decide(next: LeaveDecision): void {
        setDecisionKey((key) => key + 1);
        setDecision(next);
    }

    return (
        <>
            <Head
                title={__('Leave Request Approval - :name', {
                    name: employee?.name ?? '',
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={leaveApprovalsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Approvals')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <Avatar className="size-16 text-lg">
                        <AvatarFallback className="bg-muted font-semibold text-muted-foreground">
                            {getInitials(employee?.name ?? '')}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {employee?.name}
                            </h1>
                            <RequestStatusBadge status={leaveRequest.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            {employee?.emp_number && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Hash className="size-3.5" />
                                    <span className="font-mono">
                                        {employee.emp_number}
                                    </span>
                                </span>
                            )}
                            {leaveRequest.submitted_at && (
                                <span>
                                    {__('Submitted :date', {
                                        date: formatDateTime(
                                            leaveRequest.submitted_at,
                                        ),
                                    })}
                                </span>
                            )}
                            {nextApproval && !myTurn && (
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
                    {myTurn && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <Button
                                variant="outline"
                                onClick={() => decide('reject')}
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <CircleX className="size-4" />
                                {__('Reject')}
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => decide('postpone')}
                                className="cursor-pointer gap-2"
                            >
                                <CalendarClock className="size-4" />
                                {__('Postpone')}
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => decide('modify')}
                                className="cursor-pointer gap-2"
                            >
                                <CalendarCog className="size-4" />
                                {__('Modify')}
                            </Button>
                            <Button
                                onClick={() => decide('approve')}
                                className="cursor-pointer gap-2"
                            >
                                <CircleCheck className="size-4" />
                                {__('Approve')}
                            </Button>
                        </div>
                    )}
                </div>

                <LeaveRequestDetails
                    leaveRequest={leaveRequest}
                    currentEmployeeId={currentEmployeeId}
                />
            </div>

            <LeaveDecisionDialog
                key={decisionKey}
                leaveRequest={decision ? leaveRequest : null}
                decision={decision ?? 'approve'}
                onOpenChange={(open) => !open && setDecision(null)}
                description={__('Acting as Level :level Approver', {
                    level: mine?.level ?? '',
                })}
            />
        </>
    );
}

LeaveApprovalShow.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('Leave Approvals'), href: leaveApprovalsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

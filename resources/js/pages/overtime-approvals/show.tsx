import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    CircleCheck,
    CircleX,
    Hash,
    NotebookText,
} from 'lucide-react';
import { useState } from 'react';
import OvertimeApprovalController from '@/actions/App/Http/Controllers/OvertimeApprovalController';
import type { ApprovalDecision } from '@/components/approval-decision-dialog';
import { ApprovalDecisionDialog } from '@/components/approval-decision-dialog';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import {
    formatDateTime,
    OvertimeRequestDetails,
} from '@/pages/overtime-requests/components/overtime-request-details';
import { index as overtimeApprovalsIndex } from '@/routes/overtime-approvals';
import type { OvertimeRequest } from '@/types';

type PageProps = {
    overtimeRequest: OvertimeRequest;
    /** Whether it is the signed-in approver's turn to decide. */
    canDecide: boolean;
};

export default function OvertimeApprovalShow({
    overtimeRequest,
    canDecide,
}: PageProps) {
    const getInitials = useInitials();

    const [decision, setDecision] = useState<ApprovalDecision | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);

    const requester = overtimeRequest.requester;

    function decide(next: ApprovalDecision): void {
        setDecisionKey((key) => key + 1);
        setDecision(next);
    }

    return (
        <>
            <Head
                title={__('Overtime Request Approval - :number', {
                    number: overtimeRequest.request_number,
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={overtimeApprovalsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Approvals')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <Avatar className="size-16 text-lg">
                        <AvatarFallback className="bg-muted font-semibold text-muted-foreground">
                            {getInitials(requester?.name ?? '')}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {requester?.name ?? overtimeRequest.title}
                            </h1>
                            <RequestStatusBadge
                                status={overtimeRequest.status}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <NotebookText className="size-3.5" />
                                {overtimeRequest.title}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Hash className="size-3.5" />
                                <span className="font-mono">
                                    {overtimeRequest.request_number}
                                </span>
                            </span>
                            {overtimeRequest.submitted_at && (
                                <span>
                                    {__('Submitted :date', {
                                        date: formatDateTime(
                                            overtimeRequest.submitted_at,
                                        ),
                                    })}
                                </span>
                            )}
                        </div>
                    </div>
                    {canDecide && (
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
                                onClick={() => decide('approve')}
                                className="cursor-pointer gap-2"
                            >
                                <CircleCheck className="size-4" />
                                {__('Approve')}
                            </Button>
                        </div>
                    )}
                </div>

                <OvertimeRequestDetails overtimeRequest={overtimeRequest} />
            </div>

            <ApprovalDecisionDialog
                key={decisionKey}
                decision={decision}
                onOpenChange={(open) => !open && setDecision(null)}
                url={
                    decision === 'reject'
                        ? OvertimeApprovalController.reject.url(
                              overtimeRequest.id,
                          )
                        : OvertimeApprovalController.approve.url(
                              overtimeRequest.id,
                          )
                }
                description={__(
                    'The decision is recorded under your name for ":number".',
                    { number: overtimeRequest.request_number },
                )}
            />
        </>
    );
}

OvertimeApprovalShow.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('Overtime Approvals'), href: overtimeApprovalsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

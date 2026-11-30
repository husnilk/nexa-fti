import { nextPendingApproval } from '@/pages/leave-requests/components/leave-request-details';
import type { LeaveApproval, LeaveRequest } from '@/types';

/**
 * The approval level assigned to this employee on a request, if any. When they
 * hold more than one level, the lowest one still pending wins, else the highest.
 */
export function myApproval(
    leaveRequest: LeaveRequest,
    employeeId: string,
): LeaveApproval | undefined {
    const mine = [...(leaveRequest.leave_approvals ?? [])]
        .filter(
            (approval) => String(approval.approver_id) === String(employeeId),
        )
        .sort((a, b) => a.level - b.level);

    return (
        mine.find((approval) => approval.status === 'pending') ?? mine.at(-1)
    );
}

/** Whether the request's next pending level is this employee's, so they can act on it now. */
export function isMyTurn(
    leaveRequest: LeaveRequest,
    employeeId: string,
): boolean {
    const next = nextPendingApproval(leaveRequest);

    return (
        next !== undefined && String(next.approver_id) === String(employeeId)
    );
}

import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, FileDown, Hash, Trash2 } from 'lucide-react';
import { useState } from 'react';
import LeaveRequestController from '@/actions/App/Http/Controllers/Hr/LeaveRequestController';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as leaveRequestsIndex,
    pdf as leaveRequestPdf,
} from '@/routes/leave-requests';
import type { Auth, LeaveRequest } from '@/types';
import {
    formatDateTime,
    LeaveRequestDetails,
    isDeletable,
} from './components/leave-request-details';

type PageProps = {
    auth: Auth;
    leaveRequest: LeaveRequest;
};

export default function LeaveRequestShow({ leaveRequest }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const getInitials = useInitials();
    const canManage = can(auth, 'leave.manage');

    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const employee = leaveRequest.employee;

    function destroyRequest(): void {
        router.delete(LeaveRequestController.destroy.url(leaveRequest.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
        });
    }

    return (
        <>
            <Head
                title={__('Leave Request - :name', {
                    name: employee?.name ?? '',
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={leaveRequestsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Leave Requests')}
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
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button variant="outline" asChild className="gap-2">
                            <a href={leaveRequestPdf.url(leaveRequest.id)}>
                                <FileDown className="size-4" />
                                {__('Download PDF')}
                            </a>
                        </Button>
                        {canManage && isDeletable(leaveRequest) && (
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => setDeleteOpen(true)}
                                aria-label={__('Delete')}
                                className="cursor-pointer text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                            </Button>
                        )}
                    </div>
                </div>

                <LeaveRequestDetails leaveRequest={leaveRequest} />
            </div>

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Leave Request')}
                description={__(
                    'Are you sure you want to delete this leave request for ":name"? This action cannot be undone.',
                    { name: employee?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyRequest}
            />
        </>
    );
}

LeaveRequestShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Leave Requests'), href: leaveRequestsIndex() },
        { title: __('Request Details'), href: '' },
    ],
};

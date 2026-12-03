import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, Hash, Timer, Trash2, User } from 'lucide-react';
import { useState } from 'react';
import OvertimeRequestController from '@/actions/App/Http/Controllers/Hr/OvertimeRequestController';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as overtimeRequestsIndex } from '@/routes/overtime-requests';
import type { Auth, OvertimeRequest } from '@/types';
import {
    formatDateTime,
    OvertimeRequestDetails,
} from './components/overtime-request-details';

type PageProps = {
    auth: Auth;
    overtimeRequest: OvertimeRequest;
};

export default function OvertimeRequestShow({ overtimeRequest }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = can(auth, 'overtime.manage');

    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    function destroyRequest(): void {
        router.delete(
            OvertimeRequestController.destroy.url(overtimeRequest.id),
            {
                onStart: () => setIsDeleting(true),
                onFinish: () => setIsDeleting(false),
            },
        );
    }

    return (
        <>
            <Head title={overtimeRequest.title} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={overtimeRequestsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Overtime Requests')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <Timer className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {overtimeRequest.title}
                            </h1>
                            <RequestStatusBadge
                                status={overtimeRequest.status}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <Hash className="size-3.5" />
                                <span className="font-mono">
                                    {overtimeRequest.request_number}
                                </span>
                            </span>
                            {overtimeRequest.requester && (
                                <span className="inline-flex items-center gap-1.5">
                                    <User className="size-3.5" />
                                    {overtimeRequest.requester.name}
                                </span>
                            )}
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
                    {canManage && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => setDeleteOpen(true)}
                                aria-label={__('Delete')}
                                className="cursor-pointer text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                            </Button>
                        </div>
                    )}
                </div>

                <OvertimeRequestDetails overtimeRequest={overtimeRequest} />
            </div>

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Overtime Request')}
                description={__(
                    'Delete the overtime request ":number"? Its members and approval log are removed too. This cannot be undone.',
                    { number: overtimeRequest.request_number },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyRequest}
            />
        </>
    );
}

OvertimeRequestShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Overtime Requests'), href: overtimeRequestsIndex() },
        { title: __('Request Details'), href: '' },
    ],
};

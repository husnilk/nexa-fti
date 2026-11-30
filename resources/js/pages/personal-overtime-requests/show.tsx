import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ClipboardCheck,
    Clock,
    FileText,
    Hash,
    Hourglass,
    Pencil,
    Trash2,
    User,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import PersonalOvertimeRequestController from '@/actions/App/Http/Controllers/PersonalOvertimeRequestController';
import InputError from '@/components/input-error';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    formatDateTime,
    formatHours,
    OvertimeRequestDetails,
} from '@/pages/overtime-requests/components/overtime-request-details';
import { toDateTimeInput } from '@/pages/personal-overtime-requests/components/overtime-request-form';
import {
    edit as personalOvertimeEdit,
    index as personalOvertimeIndex,
} from '@/routes/personal-overtime-requests';
import type { OvertimeRequest } from '@/types';

type PageProps = {
    overtimeRequest: OvertimeRequest;
    currentEmployeeId: string;
};

export default function PersonalOvertimeRequestShow({
    overtimeRequest,
    currentEmployeeId,
}: PageProps) {
    const [cancelOpen, setCancelOpen] = useState(false);
    const [isCancelling, setIsCancelling] = useState(false);
    const [reportOpen, setReportOpen] = useState(false);
    const [viewReportOpen, setViewReportOpen] = useState(false);

    const isSubmitter = currentEmployeeId === overtimeRequest.submitted_by;
    const isPending = overtimeRequest.status === 'pending';
    const canModify = isSubmitter && isPending;
    const myMemberRecord = overtimeRequest.members?.find(
        (member) => member.employee_id === currentEmployeeId,
    );
    const hasReported = !!myMemberRecord?.actual_hours;
    const canReportMyWork =
        !!myMemberRecord &&
        overtimeRequest.status === 'approved' &&
        !hasReported;

    const reportForm = useForm({
        actual_start_time: toDateTimeInput(overtimeRequest.planned_start_time),
        actual_end_time: toDateTimeInput(overtimeRequest.planned_end_time),
        actual_hours: String(Number(myMemberRecord?.planned_hours ?? 0.5)),
        activity: '',
        outcome: '',
    });

    function cancelRequest(): void {
        router.delete(
            PersonalOvertimeRequestController.destroy.url(overtimeRequest.id),
            {
                onStart: () => setIsCancelling(true),
                onFinish: () => setIsCancelling(false),
            },
        );
    }

    function submitReport(e: FormEvent): void {
        e.preventDefault();

        reportForm.post(
            PersonalOvertimeRequestController.storeMyReport.url(
                overtimeRequest.id,
            ),
            {
                preserveScroll: true,
                onSuccess: () => setReportOpen(false),
            },
        );
    }

    return (
        <>
            <Head
                title={__('Overtime Request - :number', {
                    number: overtimeRequest.request_number,
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={personalOvertimeIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to My Overtime Requests')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <Clock className="size-7" />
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
                            {isPending && (
                                <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                                    <Hourglass className="size-3.5" />
                                    {__('Waiting for approval')}
                                </span>
                            )}
                        </div>
                    </div>
                    {(canModify || canReportMyWork || hasReported) && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {hasReported && (
                                <Button
                                    variant="outline"
                                    onClick={() => setViewReportOpen(true)}
                                    className="cursor-pointer gap-2"
                                >
                                    <FileText className="size-4" />
                                    {__('View My Report')}
                                </Button>
                            )}
                            {canReportMyWork && (
                                <Button
                                    onClick={() => setReportOpen(true)}
                                    className="cursor-pointer gap-2"
                                >
                                    <ClipboardCheck className="size-4" />
                                    {__('Report My Overtime Work')}
                                </Button>
                            )}
                            {canModify && (
                                <>
                                    <Button
                                        variant="outline"
                                        asChild
                                        className="cursor-pointer gap-2"
                                    >
                                        <Link
                                            href={personalOvertimeEdit(
                                                overtimeRequest.id,
                                            )}
                                        >
                                            <Pencil className="size-4" />
                                            {__('Edit')}
                                        </Link>
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        onClick={() => setCancelOpen(true)}
                                        aria-label={__('Cancel Request')}
                                        className="cursor-pointer text-destructive hover:text-destructive"
                                    >
                                        <Trash2 className="size-4" />
                                    </Button>
                                </>
                            )}
                        </div>
                    )}
                </div>

                <OvertimeRequestDetails
                    overtimeRequest={overtimeRequest}
                    currentEmployeeId={currentEmployeeId}
                />
            </div>

            <ConfirmDeleteDialog
                open={cancelOpen}
                title={__('Cancel Overtime Request')}
                description={__(
                    'Are you sure you want to cancel and delete overtime request ":title"? This action cannot be undone.',
                    { title: overtimeRequest.title },
                )}
                processing={isCancelling}
                onCancel={() => setCancelOpen(false)}
                onConfirm={cancelRequest}
            />

            <Dialog open={reportOpen} onOpenChange={setReportOpen}>
                <DialogContent className="sm:max-w-lg">
                    <form onSubmit={submitReport} className="space-y-6">
                        <DialogHeader>
                            <DialogTitle>
                                {__('Report My Overtime Work')}
                            </DialogTitle>
                            <DialogDescription>
                                {__(
                                    'Please input your actual hours worked, along with the activities performed and their outcomes.',
                                )}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="grid gap-6 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="actual_start_time">
                                    {__('Actual Start Time')}
                                </Label>
                                <Input
                                    id="actual_start_time"
                                    type="datetime-local"
                                    value={reportForm.data.actual_start_time}
                                    onChange={(e) =>
                                        reportForm.setData(
                                            'actual_start_time',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={
                                        reportForm.errors.actual_start_time
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="actual_end_time">
                                    {__('Actual End Time')}
                                </Label>
                                <Input
                                    id="actual_end_time"
                                    type="datetime-local"
                                    value={reportForm.data.actual_end_time}
                                    min={
                                        reportForm.data.actual_start_time ||
                                        undefined
                                    }
                                    onChange={(e) =>
                                        reportForm.setData(
                                            'actual_end_time',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={reportForm.errors.actual_end_time}
                                />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="actual_hours">
                                {__('Actual Hours Worked')}
                            </Label>
                            <Input
                                id="actual_hours"
                                type="number"
                                step={0.5}
                                min={0.5}
                                value={reportForm.data.actual_hours}
                                onChange={(e) =>
                                    reportForm.setData(
                                        'actual_hours',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                            <InputError
                                message={reportForm.errors.actual_hours}
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="activity">
                                {__('Activity performed')}
                            </Label>
                            <Textarea
                                id="activity"
                                rows={3}
                                placeholder={__(
                                    'Describe what tasks you performed during this overtime session...',
                                )}
                                value={reportForm.data.activity}
                                onChange={(e) =>
                                    reportForm.setData(
                                        'activity',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                            <InputError message={reportForm.errors.activity} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="outcome">{__('Outcome')}</Label>
                            <Textarea
                                id="outcome"
                                rows={3}
                                placeholder={__(
                                    'What was the result or outcome of the overtime work?',
                                )}
                                value={reportForm.data.outcome}
                                onChange={(e) =>
                                    reportForm.setData(
                                        'outcome',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                            <InputError message={reportForm.errors.outcome} />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setReportOpen(false)}
                                className="cursor-pointer"
                            >
                                {__('Cancel')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={reportForm.processing}
                                className="cursor-pointer gap-2"
                            >
                                <ClipboardCheck className="size-4" />
                                {__('Submit Report')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {myMemberRecord && (
                <Dialog open={viewReportOpen} onOpenChange={setViewReportOpen}>
                    <DialogContent className="sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>
                                {__('My Overtime Report Details')}
                            </DialogTitle>
                            <DialogDescription>
                                {__(
                                    'Details of the overtime work you submitted.',
                                )}
                            </DialogDescription>
                        </DialogHeader>

                        <dl className="grid gap-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                    {__('Actual Period')}
                                </dt>
                                <dd className="mt-1 text-foreground tabular-nums">
                                    {myMemberRecord.actual_start_time
                                        ? formatDateTime(
                                              myMemberRecord.actual_start_time,
                                          )
                                        : '—'}
                                    {' – '}
                                    {myMemberRecord.actual_end_time
                                        ? formatDateTime(
                                              myMemberRecord.actual_end_time,
                                          )
                                        : '—'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                    {__('Actual Hours')}
                                </dt>
                                <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                                    {formatHours(myMemberRecord.actual_hours)}
                                </dd>
                            </div>
                            <div className="border-t pt-4 sm:col-span-2">
                                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                    {__('Activity Performed')}
                                </dt>
                                <dd className="mt-1 whitespace-pre-line text-foreground">
                                    {myMemberRecord.activity || '—'}
                                </dd>
                            </div>
                            <div className="border-t pt-4 sm:col-span-2">
                                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                    {__('Outcome / Deliverable')}
                                </dt>
                                <dd className="mt-1 whitespace-pre-line text-foreground">
                                    {myMemberRecord.outcome || '—'}
                                </dd>
                            </div>
                        </dl>

                        <DialogFooter>
                            <Button
                                variant="outline"
                                onClick={() => setViewReportOpen(false)}
                                className="cursor-pointer"
                            >
                                {__('Close')}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}

PersonalOvertimeRequestShow.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('My Overtime Requests'), href: personalOvertimeIndex() },
        { title: __('Request Details'), href: '' },
    ],
};

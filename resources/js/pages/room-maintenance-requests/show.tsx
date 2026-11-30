import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    CalendarClock,
    CircleCheck,
    CircleX,
    DoorOpen,
    History,
    Image as ImageIcon,
    NotebookPen,
    ShieldCheck,
    Trash2,
    User,
    Wrench,
} from 'lucide-react';
import { useState } from 'react';
import RoomMaintenanceRequestController from '@/actions/App/Http/Controllers/RoomMaintenanceRequestController';
import { SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __, intlLocale } from '@/lib/i18n';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as maintenanceIndex } from '@/routes/room-maintenance-requests';
import { show as roomShow } from '@/routes/rooms';
import type { RoomMaintenance } from '@/types';
import { MaintenanceStatusBadge } from './components/maintenance-utils';
import { ProgressLogModal } from './components/progress-log-modal';

type PageProps = {
    maintenanceRequest: RoomMaintenance;
    can: {
        respond: boolean;
        addLog: boolean;
        verify: boolean;
        delete: boolean;
    };
};

const dateTimeFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
});

function formatDateTime(value: string): string {
    return dateTimeFormatter.format(new Date(value));
}

export default function RoomMaintenanceShow({
    maintenanceRequest,
    can,
}: PageProps) {
    const [logOpen, setLogOpen] = useState(false);
    const [logKey, setLogKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const room = maintenanceRequest.room;
    const logs = maintenanceRequest.room_maintenance_request_logs ?? [];
    const files = maintenanceRequest.room_maintenance_request_files ?? [];

    function respond(status: 'accepted' | 'rejected'): void {
        router.post(
            RoomMaintenanceRequestController.respond.url(maintenanceRequest.id),
            { status },
            { preserveScroll: true },
        );
    }

    function verify(): void {
        router.post(
            RoomMaintenanceRequestController.verify.url(maintenanceRequest.id),
            {},
            { preserveScroll: true },
        );
    }

    function destroyRequest(): void {
        router.delete(
            RoomMaintenanceRequestController.destroy.url(maintenanceRequest.id),
            {
                onStart: () => setIsDeleting(true),
                onFinish: () => {
                    setIsDeleting(false);
                    setDeleteOpen(false);
                },
            },
        );
    }

    return (
        <>
            <Head title={__('Maintenance Request Detail')} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={maintenanceIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Room Maintenance')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Wrench className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {room?.name ?? __('Maintenance Request')}
                            </h1>
                            <MaintenanceStatusBadge
                                status={maintenanceRequest.status}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            {maintenanceRequest.reported_by && (
                                <span className="inline-flex items-center gap-1.5">
                                    <User className="size-3.5" />
                                    {maintenanceRequest.reported_by.name}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarClock className="size-3.5" />
                                {__('Reported: :date', {
                                    date: formatDateTime(
                                        maintenanceRequest.reported_at,
                                    ),
                                })}
                            </span>
                            {maintenanceRequest.resolved_at && (
                                <span className="inline-flex items-center gap-1.5 tabular-nums">
                                    <CircleCheck className="size-3.5" />
                                    {__('Resolved: :date', {
                                        date: formatDateTime(
                                            maintenanceRequest.resolved_at,
                                        ),
                                    })}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {can.respond && (
                            <>
                                <Button
                                    variant="outline"
                                    onClick={() => respond('rejected')}
                                    className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                                >
                                    <CircleX className="size-4" />
                                    {__('Reject Request')}
                                </Button>
                                <Button
                                    onClick={() => respond('accepted')}
                                    className="cursor-pointer gap-2"
                                >
                                    <CircleCheck className="size-4" />
                                    {__('Accept Request')}
                                </Button>
                            </>
                        )}
                        {can.addLog && (
                            <Button
                                onClick={() => {
                                    setLogKey((key) => key + 1);
                                    setLogOpen(true);
                                }}
                                className="cursor-pointer gap-2"
                            >
                                <NotebookPen className="size-4" />
                                {__('Update Progress')}
                            </Button>
                        )}
                        {can.verify && (
                            <Button
                                onClick={verify}
                                className="cursor-pointer gap-2"
                            >
                                <ShieldCheck className="size-4" />
                                {__('Verify & Complete')}
                            </Button>
                        )}
                        {can.delete && (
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

                {can.verify && (
                    <div className="flex gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                        {__(
                            'The facilities team marked this as resolved. Check the room and verify the fix to close the request.',
                        )}
                    </div>
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Issue Description')}
                            icon={<Wrench className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {maintenanceRequest.issue_description}
                            </p>
                            {files.length > 0 && (
                                <div className="mt-6 grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-3">
                                    {files.map((file) =>
                                        file.file_url ? (
                                            <a
                                                key={file.id}
                                                href={file.file_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="group overflow-hidden rounded-md border"
                                            >
                                                <img
                                                    src={file.file_url}
                                                    alt={
                                                        file.description ??
                                                        __('Attachment')
                                                    }
                                                    className="aspect-video w-full object-cover transition-transform group-hover:scale-105"
                                                />
                                            </a>
                                        ) : null,
                                    )}
                                </div>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Progress History')}
                            icon={<History className="size-4" />}
                            flush
                        >
                            {logs.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__('No progress logs yet.')}
                                </p>
                            ) : (
                                <ol className="divide-y">
                                    {logs.map((log) => (
                                        <li
                                            key={log.id}
                                            className="space-y-1.5 px-6 py-4"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="text-sm font-medium text-foreground">
                                                    {log.logged_by?.name ??
                                                        __('Unknown')}
                                                </p>
                                                <MaintenanceStatusBadge
                                                    status={log.status}
                                                />
                                            </div>
                                            <p className="text-sm whitespace-pre-line text-foreground">
                                                {log.log}
                                            </p>
                                            <p className="text-xs text-muted-foreground tabular-nums">
                                                {formatDateTime(log.logged_at)}
                                                {log.verified_at &&
                                                    ` · ${__(
                                                        'Verified by :name on :date',
                                                        {
                                                            name:
                                                                log.verified_by
                                                                    ?.name ??
                                                                '',
                                                            date: formatDateTime(
                                                                log.verified_at,
                                                            ),
                                                        },
                                                    )}`}
                                            </p>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Room Details')}
                            icon={<DoorOpen className="size-4" />}
                        >
                            {room ? (
                                <dl className="space-y-3 text-sm">
                                    <div className="flex items-center gap-2">
                                        <DoorOpen className="size-4 text-muted-foreground" />
                                        <Link
                                            href={roomShow(room.id)}
                                            className="font-medium text-foreground hover:underline"
                                        >
                                            {room.name}
                                        </Link>
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {room.code}
                                        </span>
                                    </div>
                                    {room.building && (
                                        <div className="flex items-center gap-2 text-muted-foreground">
                                            <Building2 className="size-4" />
                                            {room.building.name}
                                        </div>
                                    )}
                                </dl>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    —
                                </p>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Requester')}
                            icon={<User className="size-4" />}
                        >
                            {maintenanceRequest.reported_by ? (
                                <div className="text-sm">
                                    <p className="font-medium text-foreground">
                                        {maintenanceRequest.reported_by.name}
                                    </p>
                                    {maintenanceRequest.reported_by
                                        .emp_number && (
                                        <p className="font-mono text-xs text-muted-foreground">
                                            {
                                                maintenanceRequest.reported_by
                                                    .emp_number
                                            }
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    —
                                </p>
                            )}
                        </SectionCard>

                        {files.length === 0 && (
                            <SectionCard
                                title={__('Attachment')}
                                icon={<ImageIcon className="size-4" />}
                            >
                                <p className="text-sm text-muted-foreground">
                                    {__('No photo was attached.')}
                                </p>
                            </SectionCard>
                        )}
                    </div>
                </div>
            </div>

            <ProgressLogModal
                key={logKey}
                open={logOpen}
                onOpenChange={setLogOpen}
                requestId={maintenanceRequest.id}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Request')}
                description={__(
                    'Delete this maintenance request for ":room" and its photos? This cannot be undone.',
                    { room: room?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyRequest}
            />
        </>
    );
}

RoomMaintenanceShow.layout = {
    breadcrumbs: [
        { title: __('Room Maintenance'), href: maintenanceIndex() },
        { title: __('Detail'), href: '' },
    ],
};

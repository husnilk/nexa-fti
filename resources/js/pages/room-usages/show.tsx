import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Building2,
    CalendarRange,
    CircleCheck,
    CircleX,
    Clock,
    DoorOpen,
    Hash,
    Mail,
    ShieldCheck,
    Trash2,
    User,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import RoomUsageController from '@/actions/App/Http/Controllers/RoomUsageController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as roomUsagesIndex } from '@/routes/room-usages';
import { show as roomShow } from '@/routes/rooms';
import type { RoomBooking } from '@/types';
import {
    BookingStatusBadge,
    formatBookingDay,
    formatBookingLength,
    formatBookingTime,
} from './components/booking-utils';

type PageProps = {
    roomUsage: RoomBooking;
    conflicts: RoomBooking[];
    can: { approve: boolean; delete: boolean };
};

export default function RoomUsageShow({
    roomUsage,
    conflicts,
    can,
}: PageProps) {
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const room = roomUsage.room;

    function decide(action: 'approve' | 'reject'): void {
        router.post(
            RoomUsageController[action].url(roomUsage.id),
            {},
            { preserveScroll: true },
        );
    }

    function destroyBooking(): void {
        router.delete(RoomUsageController.destroy.url(roomUsage.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <>
            <Head title={__('Room Usage Detail')} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={roomUsagesIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Room Usages')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <CalendarRange className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {room?.name ?? __('Room Usage Proposal')}
                            </h1>
                            <BookingStatusBadge status={roomUsage.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <CalendarRange className="size-3.5" />
                                {formatBookingDay(roomUsage.date)}
                            </span>
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <Clock className="size-3.5" />
                                {formatBookingTime(
                                    roomUsage.start_time,
                                    roomUsage.end_time,
                                )}
                            </span>
                            {roomUsage.user && (
                                <span className="inline-flex items-center gap-1.5">
                                    <User className="size-3.5" />
                                    {roomUsage.user.name}
                                </span>
                            )}
                        </div>
                    </div>
                    {(can.approve || can.delete) && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {can.approve && (
                                <>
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
                                        disabled={conflicts.length > 0}
                                        title={
                                            conflicts.length > 0
                                                ? __(
                                                      'The room is already booked for part of this time.',
                                                  )
                                                : undefined
                                        }
                                        className="cursor-pointer gap-2"
                                    >
                                        <CircleCheck className="size-4" />
                                        {__('Approve')}
                                    </Button>
                                </>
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
                    )}
                </div>

                {conflicts.length > 0 && roomUsage.status === 'requested' && (
                    <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        <div className="space-y-1">
                            <p className="font-medium">
                                {__(
                                    'The room is already booked for part of this time.',
                                )}
                            </p>
                            <ul className="space-y-0.5">
                                {conflicts.map((conflict) => (
                                    <li key={conflict.id}>
                                        <Link
                                            href={RoomUsageController.show.url(
                                                conflict.id,
                                            )}
                                            className="underline-offset-2 hover:underline"
                                        >
                                            {formatBookingTime(
                                                conflict.start_time,
                                                conflict.end_time,
                                            )}
                                            {' · '}
                                            {conflict.user?.name}
                                            {conflict.purpose &&
                                                ` · ${conflict.purpose}`}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Schedule')}
                            icon={<Clock className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-3 gap-px bg-border">
                                <Metric
                                    label={__('Date')}
                                    value={formatBookingDay(roomUsage.date)}
                                />
                                <Metric
                                    label={__('Time')}
                                    value={formatBookingTime(
                                        roomUsage.start_time,
                                        roomUsage.end_time,
                                    )}
                                />
                                <Metric
                                    label={__('Duration')}
                                    value={formatBookingLength(
                                        roomUsage.start_time,
                                        roomUsage.end_time,
                                    )}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Purpose')}
                            icon={<CalendarRange className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {roomUsage.purpose || (
                                    <span className="text-muted-foreground">
                                        —
                                    </span>
                                )}
                            </p>
                            {roomUsage.approved_by && (
                                <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
                                    {roomUsage.status === 'rejected'
                                        ? __('Rejected by :name', {
                                              name: roomUsage.approved_by.name,
                                          })
                                        : __('Approved by :name', {
                                              name: roomUsage.approved_by.name,
                                          })}
                                </p>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Room Information')}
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
                                    </div>
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Hash className="size-4" />
                                        <span className="font-mono">
                                            {room.code}
                                        </span>
                                    </div>
                                    {room.building && (
                                        <div className="flex items-center gap-2 text-muted-foreground">
                                            <Building2 className="size-4" />
                                            {room.building.name}
                                        </div>
                                    )}
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Users className="size-4" />
                                        {__(':count people', {
                                            count: room.capacity,
                                        })}
                                    </div>
                                </dl>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    —
                                </p>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Approver')}
                            icon={<ShieldCheck className="size-4" />}
                        >
                            {room?.responsible_employee ? (
                                <div className="space-y-1 text-sm">
                                    <p className="font-medium text-foreground">
                                        {room.responsible_employee.name}
                                    </p>
                                    <p className="text-muted-foreground">
                                        {__(
                                            'Responsible for this room, so they approve its bookings.',
                                        )}
                                    </p>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {__(
                                        'This room has no responsible employee, so anyone with room approval authority approves its bookings.',
                                    )}
                                </p>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Requester Information')}
                            icon={<User className="size-4" />}
                        >
                            {roomUsage.user ? (
                                <div className="space-y-2 text-sm">
                                    <p className="font-medium text-foreground">
                                        {roomUsage.user.name}
                                    </p>
                                    {roomUsage.user.email && (
                                        <p className="flex items-center gap-2 text-muted-foreground">
                                            <Mail className="size-4" />
                                            {roomUsage.user.email}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    —
                                </p>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Proposal')}
                description={__(
                    'Delete the booking request for ":room"? This cannot be undone.',
                    { room: room?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyBooking}
            />
        </>
    );
}

RoomUsageShow.layout = {
    breadcrumbs: [
        { title: __('Room Usages'), href: roomUsagesIndex() },
        { title: __('Detail'), href: '' },
    ],
};

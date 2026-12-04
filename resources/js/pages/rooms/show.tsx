import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    CalendarCheck,
    DoorOpen,
    Globe,
    Hash,
    Layers,
    Lock,
    Package,
    Pencil,
    Trash2,
    User,
    Users,
    Wrench,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import RoomController from '@/actions/App/Http/Controllers/RoomController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __, intlLocale } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { show as buildingShow } from '@/routes/buildings';
import { show as employeeShow } from '@/routes/employees';
import { index as roomsIndex } from '@/routes/rooms';
import type { Auth, ManagedRoom, RoomFormOptions } from '@/types';
import { RoomFormModal } from './components/room-form-modal';
import {
    acquisitionLabels,
    conditionLabels,
    roomDeleteBlockedReason,
    RoomStatusBadge,
} from './components/room-utils';

type PageProps = RoomFormOptions & {
    auth: Auth;
    room: ManagedRoom;
};

const currencyFormatter = new Intl.NumberFormat(intlLocale(), {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

/** A labelled value in a details card. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="space-y-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="text-sm text-foreground">{children}</dd>
        </div>
    );
}

export default function RoomShow({ room, buildings, employees }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'room.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const asset = room.asset;
    const blockedReason = roomDeleteBlockedReason(room);

    function destroyRoom(): void {
        router.delete(RoomController.destroy.url(room.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <>
            <Head title={__('Room Detail: :name', { name: room.name })} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={roomsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Rooms')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <DoorOpen className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {room.name}
                            </h1>
                            <RoomStatusBadge status={asset?.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <Hash className="size-3.5" />
                                <span className="font-mono">{room.code}</span>
                            </span>
                            {room.building && (
                                <Link
                                    href={buildingShow(room.building.id)}
                                    className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
                                >
                                    <Building2 className="size-3.5" />
                                    {room.building.name}
                                </Link>
                            )}
                            {room.floor && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Layers className="size-3.5" />
                                    {__('Floor :floor', { floor: room.floor })}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1.5">
                                {room.is_public ? (
                                    <Globe className="size-3.5" />
                                ) : (
                                    <Lock className="size-3.5" />
                                )}
                                {room.is_public ? __('Public') : __('Private')}
                            </span>
                        </div>
                    </div>
                    {mayManage && (
                        <div className="flex shrink-0 items-center gap-2">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setFormKey((key) => key + 1);
                                    setFormOpen(true);
                                }}
                                className="cursor-pointer gap-2"
                            >
                                <Pencil className="size-4" />
                                {__('Edit')}
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => setDeleteOpen(true)}
                                disabled={blockedReason !== null}
                                title={blockedReason ?? undefined}
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                                {__('Delete')}
                            </Button>
                        </div>
                    )}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Room Information')}
                            icon={<DoorOpen className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-3 gap-px bg-border">
                                <Metric
                                    label={__('Capacity')}
                                    value={__(':count people', {
                                        count: room.capacity,
                                    })}
                                />
                                <Metric
                                    label={__('Bookings')}
                                    value={room.room_usages_count ?? 0}
                                />
                                <Metric
                                    label={__('Maintenance Requests')}
                                    value={
                                        room.room_maintenance_requests_count ??
                                        0
                                    }
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Asset Information')}
                            icon={<Package className="size-4" />}
                        >
                            {asset ? (
                                <dl className="grid gap-6 sm:grid-cols-2">
                                    <Detail label={__('Asset Name')}>
                                        {asset.name}
                                    </Detail>
                                    <Detail label={__('Asset Code')}>
                                        <span className="font-mono">
                                            {asset.code}
                                        </span>
                                    </Detail>
                                    <Detail label={__('Acquisition')}>
                                        {asset.acquisition_type
                                            ? __(
                                                  acquisitionLabels[
                                                      asset.acquisition_type
                                                  ],
                                              )
                                            : '—'}
                                        {asset.acquisition_date && (
                                            <span className="block text-xs text-muted-foreground tabular-nums">
                                                {formatAttendanceDate(
                                                    asset.acquisition_date,
                                                )}
                                            </span>
                                        )}
                                    </Detail>
                                    <Detail label={__('Cost')}>
                                        {asset.acquisition_cost != null
                                            ? currencyFormatter.format(
                                                  Number(
                                                      asset.acquisition_cost,
                                                  ),
                                              )
                                            : '—'}
                                    </Detail>
                                    <Detail label={__('Condition')}>
                                        <span className="inline-flex items-center gap-1.5">
                                            <Wrench className="size-3.5 text-muted-foreground" />
                                            {asset.condition
                                                ? __(
                                                      conditionLabels[
                                                          asset.condition
                                                      ],
                                                  )
                                                : '—'}
                                        </span>
                                    </Detail>
                                    <Detail label={__('Status')}>
                                        <RoomStatusBadge
                                            status={asset.status}
                                        />
                                    </Detail>
                                </dl>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {__(
                                        'No asset record is linked to this room.',
                                    )}
                                </p>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Responsible Employee')}
                            icon={<User className="size-4" />}
                        >
                            {room.responsible_employee ? (
                                <Link
                                    href={employeeShow(
                                        room.responsible_employee.id,
                                    )}
                                    className="block text-sm hover:underline"
                                >
                                    <span className="font-medium text-foreground">
                                        {room.responsible_employee.name}
                                    </span>
                                    {room.responsible_employee.emp_number && (
                                        <span className="block font-mono text-xs text-muted-foreground">
                                            {
                                                room.responsible_employee
                                                    .emp_number
                                            }
                                        </span>
                                    )}
                                </Link>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    —
                                </p>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Availability')}
                            icon={<CalendarCheck className="size-4" />}
                        >
                            <p className="flex items-start gap-2 text-sm text-muted-foreground">
                                <Users className="mt-0.5 size-4 shrink-0" />
                                {room.is_public
                                    ? __(
                                          'Public rooms can be booked by anyone through Room Usages.',
                                      )
                                    : __(
                                          'Private room: only staff responsible for it can arrange its use.',
                                      )}
                            </p>
                        </SectionCard>
                    </div>
                </div>
            </div>

            <RoomFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                room={room}
                buildings={buildings}
                employees={employees}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Room')}
                description={__(
                    'Delete the room ":name" and its asset record? This cannot be undone.',
                    { name: room.name },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyRoom}
            />
        </>
    );
}

RoomShow.layout = {
    breadcrumbs: [
        { title: __('Rooms'), href: roomsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

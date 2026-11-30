import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    ChevronRight,
    DoorOpen,
    Globe,
    Hash,
    Lock,
    Pencil,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import BuildingController from '@/actions/App/Http/Controllers/BuildingController';
import {
    EmptyState,
    Metric,
    SectionCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { RoomStatusBadge } from '@/pages/rooms/components/room-utils';
import { index as buildingsIndex } from '@/routes/buildings';
import { index as roomsIndex, show as roomShow } from '@/routes/rooms';
import type { Auth, BuildingRow } from '@/types';
import { BuildingFormModal } from './components/building-form-modal';

type PageProps = {
    auth: Auth;
    building: BuildingRow;
};

export default function BuildingShow({ building }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'building.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const rooms = building.rooms ?? [];
    const publicCount = rooms.filter((room) => room.is_public).length;

    function destroyBuilding(): void {
        router.delete(BuildingController.destroy.url(building.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <>
            <Head title={building.name} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={buildingsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Buildings')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Building2 className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {building.name}
                        </h1>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <Hash className="size-3.5" />
                                <span className="font-mono">
                                    {building.code}
                                </span>
                            </span>
                            {building.description && (
                                <span>{building.description}</span>
                            )}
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
                                disabled={rooms.length > 0}
                                title={
                                    rooms.length > 0
                                        ? __('Still has rooms')
                                        : undefined
                                }
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                                {__('Delete')}
                            </Button>
                        </div>
                    )}
                </div>

                <SectionCard
                    title={__('Overview')}
                    icon={<Building2 className="size-4" />}
                    flush
                >
                    <div className="grid grid-cols-3 gap-px bg-border">
                        <Metric
                            label={__('Rooms')}
                            value={building.rooms_count ?? rooms.length}
                        />
                        <Metric
                            label={__('Total Capacity')}
                            value={Number(
                                building.rooms_sum_capacity ?? 0,
                            ).toLocaleString()}
                        />
                        <Metric
                            label={__('Public Rooms')}
                            value={publicCount}
                        />
                    </div>
                </SectionCard>

                <SectionCard
                    title={__('Rooms')}
                    icon={<DoorOpen className="size-4" />}
                    flush
                    action={
                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="cursor-pointer gap-1.5"
                        >
                            <Link
                                href={roomsIndex({
                                    query: { building: building.id },
                                })}
                            >
                                {__('Open in Rooms')}
                                <ChevronRight className="size-3.5" />
                            </Link>
                        </Button>
                    }
                >
                    {rooms.length === 0 ? (
                        <EmptyState
                            icon={<DoorOpen className="size-6" />}
                            title={__('No rooms in this building yet')}
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[720px] border-collapse text-left">
                                <thead>
                                    <tr className={tableHeadRowClass}>
                                        <th className="px-6 py-3">
                                            {__('Room')}
                                        </th>
                                        <th className="w-24 px-6 py-3">
                                            {__('Floor')}
                                        </th>
                                        <th className="w-28 px-6 py-3 text-right">
                                            {__('Capacity')}
                                        </th>
                                        <th className="px-6 py-3">
                                            {__('Responsible Employee')}
                                        </th>
                                        <th className="w-28 px-6 py-3">
                                            {__('Access')}
                                        </th>
                                        <th className="px-6 py-3">
                                            {__('Status')}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-sm">
                                    {rooms.map((room) => (
                                        <tr
                                            key={room.id}
                                            onClick={() =>
                                                router.visit(
                                                    roomShow.url(room.id),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="px-6 py-4">
                                                <p className="font-medium text-foreground">
                                                    {room.name}
                                                </p>
                                                <p className="font-mono text-xs text-muted-foreground">
                                                    {room.code}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {room.floor || '—'}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Users className="size-3.5 text-muted-foreground" />
                                                    {room.capacity}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {room.responsible_employee
                                                    ?.name ?? '—'}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                                    {room.is_public ? (
                                                        <Globe className="size-3.5" />
                                                    ) : (
                                                        <Lock className="size-3.5" />
                                                    )}
                                                    {room.is_public
                                                        ? __('Public')
                                                        : __('Private')}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <RoomStatusBadge
                                                    status={room.asset?.status}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </SectionCard>
            </div>

            <BuildingFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                building={building}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Building')}
                description={__(
                    'Delete the building ":name"? This cannot be undone.',
                    { name: building.name },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyBuilding}
            />
        </>
    );
}

BuildingShow.layout = {
    breadcrumbs: [
        { title: __('Rooms'), href: roomsIndex() },
        { title: __('Buildings'), href: buildingsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

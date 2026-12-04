import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Building2,
    CircleCheck,
    DoorOpen,
    Eye,
    Globe,
    Lock,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
    Users,
    Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import RoomController from '@/actions/App/Http/Controllers/RoomController';
import type { Paginated } from '@/components/management-ui';
import {
    EmptyState,
    PageHeader,
    PaginationFooter,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useDebounce } from '@/hooks/use-debounce';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as buildingsIndex } from '@/routes/buildings';
import { index as roomsIndex, show as roomShow } from '@/routes/rooms';
import type { Auth, ManagedRoom, RoomFormOptions, RoomStatus } from '@/types';
import { RoomFormModal } from './components/room-form-modal';
import {
    roomDeleteBlockedReason,
    RoomStatusBadge,
    roomStatusLabels,
} from './components/room-utils';

type PageProps = RoomFormOptions & {
    auth: Auth;
    rooms: Paginated<ManagedRoom>;
    summary: {
        total: number;
        available: number;
        maintenance: number;
        capacity: number;
    };
    perPageOptions: number[];
    filters: {
        search: string;
        status: string;
        building: string;
        per_page: number;
    };
};

const statusOptions = Object.keys(roomStatusLabels) as RoomStatus[];

export default function RoomsIndex({
    rooms,
    summary,
    buildings,
    employees,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'room.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';
    const building = filters.building || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<ManagedRoom | null>(null);
    const [deleting, setDeleting] = useState<ManagedRoom | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            roomsIndex(),
            {
                search: next.search || undefined,
                status:
                    next.status && next.status !== 'all'
                        ? next.status
                        : undefined,
                building:
                    next.building && next.building !== 'all'
                        ? next.building
                        : undefined,
                per_page: next.per_page,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }

    useEffect(() => {
        if (debouncedSearch !== currentSearch) {
            applyFilters({ search: debouncedSearch });
        }
        // applyFilters reads the current props; only the search drives this.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentSearch, debouncedSearch]);

    function openForm(room: ManagedRoom | null): void {
        setEditing(room);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(RoomController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered =
        currentSearch !== '' || status !== 'all' || building !== 'all';

    return (
        <>
            <Head title={__('Rooms')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Rooms')}
                    description={__(
                        'Rooms in each building, who looks after them and whether they can be booked.',
                    )}
                    icon={<DoorOpen />}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <Link href={buildingsIndex()}>
                                    <Building2 className="size-4" />
                                    {__('Buildings')}
                                </Link>
                            </Button>
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Room')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Rooms')}
                        icon={<DoorOpen className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Available')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.available}
                    />
                    <Stat
                        label={__('Under Maintenance')}
                        icon={<Wrench className="size-5" />}
                        value={summary.maintenance}
                    />
                    <Stat
                        label={__('Total Capacity')}
                        icon={<Users className="size-5" />}
                        value={summary.capacity.toLocaleString()}
                        hint={__('Seats across all rooms')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search room, code or building...',
                                )}
                            />
                            <Select
                                value={building}
                                onValueChange={(value) =>
                                    applyFilters({ building: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-48 bg-background"
                                    aria-label={__('Building')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Buildings')}
                                    </SelectItem>
                                    {buildings.map((option) => (
                                        <SelectItem
                                            key={option.id}
                                            value={option.id}
                                        >
                                            {option.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Select
                                value={status}
                                onValueChange={(value) =>
                                    applyFilters({ status: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-40 bg-background"
                                    aria-label={__('Status')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Statuses')}
                                    </SelectItem>
                                    {statusOptions.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {__(roomStatusLabels[option])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={rooms}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[960px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Room')}</th>
                                <th className="px-6 py-3">{__('Building')}</th>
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
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {rooms.data.length === 0 ? (
                                <tr>
                                    <td colSpan={8}>
                                        <EmptyState
                                            icon={
                                                <DoorOpen className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No rooms match the filters',
                                                      )
                                                    : __('No rooms yet')
                                            }
                                            action={
                                                mayManage &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Room')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                rooms.data.map((room) => {
                                    const blockedReason =
                                        roomDeleteBlockedReason(room);

                                    return (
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
                                                <div className="flex items-center gap-3">
                                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                                        <DoorOpen className="size-4" />
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="truncate font-medium text-foreground">
                                                            {room.name}
                                                        </p>
                                                        <p className="truncate font-mono text-xs text-muted-foreground">
                                                            {room.code}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-foreground">
                                                {room.building?.name ?? '—'}
                                            </td>
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {room.floor || '—'}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {room.capacity}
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
                                            <td
                                                className="px-6 py-4"
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
                                            >
                                                <div className="flex items-center justify-end gap-1">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger
                                                            asChild
                                                        >
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                aria-label={__(
                                                                    'Actions',
                                                                )}
                                                                className="size-8 cursor-pointer text-muted-foreground"
                                                            >
                                                                <MoreHorizontal className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent
                                                            align="end"
                                                            className="w-56"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    router.visit(
                                                                        roomShow.url(
                                                                            room.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {mayManage && (
                                                                <>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            openForm(
                                                                                room,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                        {__(
                                                                            'Edit',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            setDeleting(
                                                                                room,
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            blockedReason !==
                                                                            null
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        <span className="flex flex-col">
                                                                            {__(
                                                                                'Delete',
                                                                            )}
                                                                            {blockedReason && (
                                                                                <span className="text-xs text-muted-foreground">
                                                                                    {
                                                                                        blockedReason
                                                                                    }
                                                                                </span>
                                                                            )}
                                                                        </span>
                                                                    </DropdownMenuItem>
                                                                </>
                                                            )}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <RoomFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                room={editing}
                buildings={buildings}
                employees={employees}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Room')}
                description={__(
                    'Delete the room ":name" and its asset record? This cannot be undone.',
                    { name: deleting?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

RoomsIndex.layout = {
    breadcrumbs: [{ title: __('Rooms'), href: roomsIndex() }],
};

import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    CalendarRange,
    CalendarX,
    CircleCheck,
    CircleX,
    Eye,
    MoreHorizontal,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import RoomUsageController from '@/actions/App/Http/Controllers/RoomUsageController';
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
import {
    index as roomUsagesIndex,
    report as roomUsagesReport,
    show as roomUsageShow,
} from '@/routes/room-usages';
import type { Auth, BookableRoom, RoomBooking, RoomUsageStatus } from '@/types';
import type { AccountEmployee } from '@/types/account';
import { BookingFormModal } from './components/booking-form-modal';
import {
    BookingStatusBadge,
    bookingStatusLabels,
    formatBookingDay,
    formatBookingTime,
} from './components/booking-utils';

type PageProps = {
    auth: Auth;
    roomUsages: Paginated<RoomBooking>;
    summary: {
        pending: number;
        upcoming: number;
        today: number;
        rejected: number;
        awaiting: number;
    };
    rooms: BookableRoom[];
    requesters: AccountEmployee[];
    canSeeAll: boolean;
    isApprover: boolean;
    perPageOptions: number[];
    filters: { search: string; status: string; room: string; per_page: number };
};

const statusOptions = Object.keys(bookingStatusLabels) as RoomUsageStatus[];

export default function RoomUsagesIndex({
    roomUsages,
    summary,
    rooms,
    requesters,
    canSeeAll,
    isApprover,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayRequest = can(auth, 'room.request') || can(auth, 'room.manage');
    const mayManage = can(auth, 'room.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';
    const room = filters.room || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleting, setDeleting] = useState<RoomBooking | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            roomUsagesIndex(),
            {
                search: next.search || undefined,
                status:
                    next.status && next.status !== 'all'
                        ? next.status
                        : undefined,
                room: next.room && next.room !== 'all' ? next.room : undefined,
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

    function openForm(): void {
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function decide(booking: RoomBooking, action: 'approve' | 'reject'): void {
        router.post(
            RoomUsageController[action].url(booking.id),
            {},
            { preserveScroll: true },
        );
    }

    function mayDelete(booking: RoomBooking): boolean {
        return (
            booking.status === 'requested' &&
            (mayManage || String(booking.user_id) === String(auth.user.id))
        );
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(RoomUsageController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered =
        currentSearch !== '' || status !== 'all' || room !== 'all';
    const columnCount = canSeeAll ? 6 : 5;

    return (
        <>
            <Head title={__('Room Usages')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Room Usages')}
                    description={
                        canSeeAll
                            ? __(
                                  'Room booking requests and their approval, for every public room.',
                              )
                            : __(
                                  'Your room booking requests and their approval.',
                              )
                    }
                    icon={<CalendarRange />}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <Link href={roomUsagesReport()}>
                                    <CalendarDays className="size-4" />
                                    {__('Usage Report')}
                                </Link>
                            </Button>
                            {mayRequest && (
                                <Button
                                    onClick={openForm}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Propose Usage')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Pending')}
                        icon={<CalendarClock className="size-5" />}
                        value={summary.pending}
                        hint={
                            isApprover
                                ? __(':count awaiting your approval', {
                                      count: summary.awaiting,
                                  })
                                : __('Waiting for approval')
                        }
                    />
                    <Stat
                        label={__('Today')}
                        icon={<CalendarDays className="size-5" />}
                        value={summary.today}
                        hint={__('Approved bookings')}
                    />
                    <Stat
                        label={__('Upcoming')}
                        icon={<CalendarCheck className="size-5" />}
                        value={summary.upcoming}
                        hint={__('Approved, not started yet')}
                    />
                    <Stat
                        label={__('Rejected')}
                        icon={<CalendarX className="size-5" />}
                        value={summary.rejected}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={
                                    canSeeAll
                                        ? __(
                                              'Search room, purpose or requester...',
                                          )
                                        : __('Search room or purpose...')
                                }
                            />
                            <Select
                                value={room}
                                onValueChange={(value) =>
                                    applyFilters({ room: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-44 bg-background"
                                    aria-label={__('Room')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Rooms')}
                                    </SelectItem>
                                    {rooms.map((option) => (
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
                                    className="w-48 bg-background"
                                    aria-label={__('Status')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Statuses')}
                                    </SelectItem>
                                    {isApprover && (
                                        <SelectItem value="awaiting">
                                            {__('Awaiting My Approval')}
                                        </SelectItem>
                                    )}
                                    {statusOptions.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {__(bookingStatusLabels[option])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={roomUsages}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[900px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Room')}</th>
                                <th className="px-6 py-3">{__('Schedule')}</th>
                                <th className="px-6 py-3">{__('Purpose')}</th>
                                {canSeeAll && (
                                    <th className="px-6 py-3">
                                        {__('Requester')}
                                    </th>
                                )}
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {roomUsages.data.length === 0 ? (
                                <tr>
                                    <td colSpan={columnCount}>
                                        <EmptyState
                                            icon={
                                                <CalendarRange className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No bookings match the filters',
                                                      )
                                                    : __(
                                                          'No room usage requests found.',
                                                      )
                                            }
                                            action={
                                                mayRequest &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={openForm}
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Propose Usage')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                roomUsages.data.map((booking) => {
                                    const canDecide =
                                        booking.can_approve === true;
                                    const canDelete = mayDelete(booking);

                                    return (
                                        <tr
                                            key={booking.id}
                                            onClick={() =>
                                                router.visit(
                                                    roomUsageShow.url(
                                                        booking.id,
                                                    ),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="px-6 py-4">
                                                <p className="font-medium text-foreground">
                                                    {booking.room?.name ?? '—'}
                                                </p>
                                                <p className="font-mono text-xs text-muted-foreground">
                                                    {booking.room?.code}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <p className="text-foreground">
                                                    {formatBookingDay(
                                                        booking.date,
                                                    )}
                                                </p>
                                                <p className="text-xs text-muted-foreground tabular-nums">
                                                    {formatBookingTime(
                                                        booking.start_time,
                                                        booking.end_time,
                                                    )}
                                                </p>
                                            </td>
                                            <td className="max-w-72 px-6 py-4">
                                                <p className="line-clamp-2 text-muted-foreground">
                                                    {booking.purpose || '—'}
                                                </p>
                                            </td>
                                            {canSeeAll && (
                                                <td className="px-6 py-4 text-foreground">
                                                    {booking.user?.name ?? '—'}
                                                </td>
                                            )}
                                            <td className="px-6 py-4">
                                                <BookingStatusBadge
                                                    status={booking.status}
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
                                                            className="w-44"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    router.visit(
                                                                        roomUsageShow.url(
                                                                            booking.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {canDecide && (
                                                                <>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            decide(
                                                                                booking,
                                                                                'approve',
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <CircleCheck className="size-4" />
                                                                        {__(
                                                                            'Approve',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            decide(
                                                                                booking,
                                                                                'reject',
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <CircleX className="size-4" />
                                                                        {__(
                                                                            'Reject',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                </>
                                                            )}
                                                            {canDelete && (
                                                                <>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            setDeleting(
                                                                                booking,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        {__(
                                                                            'Delete',
                                                                        )}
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

            <BookingFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                rooms={rooms}
                requesters={mayManage ? requesters : null}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Proposal')}
                description={__(
                    'Delete the booking request for ":room"? This cannot be undone.',
                    { room: deleting?.room?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

RoomUsagesIndex.layout = {
    breadcrumbs: [{ title: __('Room Usages'), href: roomUsagesIndex() }],
};

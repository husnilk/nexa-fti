import { Head, router, usePage } from '@inertiajs/react';
import {
    CircleAlert,
    CircleCheck,
    Eye,
    Hammer,
    MoreHorizontal,
    Plus,
    ShieldCheck,
    Trash2,
    Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import RoomMaintenanceRequestController from '@/actions/App/Http/Controllers/RoomMaintenanceRequestController';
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
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as maintenanceIndex,
    show as maintenanceShow,
} from '@/routes/room-maintenance-requests';
import type { Auth, MaintenanceStatus, RoomMaintenance } from '@/types';
import {
    MaintenanceStatusBadge,
    maintenanceStatusLabels,
} from './components/maintenance-utils';
import type { MaintenanceRoomOption } from './components/report-issue-modal';
import { ReportIssueModal } from './components/report-issue-modal';

type PageProps = {
    auth: Auth;
    requests: Paginated<RoomMaintenance>;
    summary: {
        reported: number;
        in_progress: number;
        resolved: number;
        verified: number;
    };
    rooms: MaintenanceRoomOption[];
    canSeeAll: boolean;
    currentEmployeeId: string;
    perPageOptions: number[];
    filters: { search: string; status: string; room: string; per_page: number };
};

const statusOptions = Object.keys(
    maintenanceStatusLabels,
) as MaintenanceStatus[];

export default function RoomMaintenanceIndex({
    requests,
    summary,
    rooms,
    canSeeAll,
    currentEmployeeId,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'maintenance.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';
    const room = filters.room || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleting, setDeleting] = useState<RoomMaintenance | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            maintenanceIndex(),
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

    /** Mirrors the policy: the reporter while still reported, or a maintenance manager. */
    function mayDelete(request: RoomMaintenance): boolean {
        return (
            mayManage ||
            (String(request.reported_by_id) === String(currentEmployeeId) &&
                request.status === 'reported')
        );
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(
            RoomMaintenanceRequestController.destroy.url(deleting.id),
            {
                preserveScroll: true,
                onStart: () => setIsDeleting(true),
                onFinish: () => {
                    setIsDeleting(false);
                    setDeleting(null);
                },
            },
        );
    }

    const isFiltered =
        currentSearch !== '' || status !== 'all' || room !== 'all';
    const columnCount = canSeeAll ? 6 : 5;

    return (
        <>
            <Head title={__('Room Maintenance')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Room Maintenance')}
                    description={
                        canSeeAll
                            ? __(
                                  'Problems reported in rooms and the work done to fix them.',
                              )
                            : __(
                                  'Problems you reported in rooms and the work done to fix them.',
                              )
                    }
                    icon={<Wrench />}
                    actions={
                        <Button
                            onClick={openForm}
                            className="cursor-pointer gap-2"
                        >
                            <Plus className="size-4" />
                            {__('Report Issue')}
                        </Button>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Reported')}
                        icon={<CircleAlert className="size-5" />}
                        value={summary.reported}
                        hint={__('Waiting for a response')}
                    />
                    <Stat
                        label={__('In Progress')}
                        icon={<Hammer className="size-5" />}
                        value={summary.in_progress}
                        hint={__('Accepted or being worked on')}
                    />
                    <Stat
                        label={__('Resolved')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.resolved}
                        hint={__('Waiting for the reporter to verify')}
                    />
                    <Stat
                        label={__('Verified')}
                        icon={<ShieldCheck className="size-5" />}
                        value={summary.verified}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search issue or room...')}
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
                                            {__(
                                                maintenanceStatusLabels[option],
                                            )}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={requests}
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
                                <th className="px-6 py-3">{__('Issue')}</th>
                                {canSeeAll && (
                                    <th className="px-6 py-3">
                                        {__('Reported By')}
                                    </th>
                                )}
                                <th className="px-6 py-3">
                                    {__('Date Reported')}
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
                            {requests.data.length === 0 ? (
                                <tr>
                                    <td colSpan={columnCount}>
                                        <EmptyState
                                            icon={<Wrench className="size-6" />}
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No maintenance requests match the filters',
                                                      )
                                                    : __(
                                                          'No maintenance requests found.',
                                                      )
                                            }
                                            action={
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={openForm}
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Report Issue')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                requests.data.map((request) => (
                                    <tr
                                        key={request.id}
                                        onClick={() =>
                                            router.visit(
                                                maintenanceShow.url(request.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <p className="font-medium text-foreground">
                                                {request.room?.name ?? '—'}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {request.room?.code}
                                            </p>
                                        </td>
                                        <td className="max-w-96 px-6 py-4">
                                            <p className="line-clamp-2 text-foreground">
                                                {request.issue_description}
                                            </p>
                                            {(request.room_maintenance_request_logs_count ??
                                                0) > 0 && (
                                                <p className="text-xs text-muted-foreground">
                                                    {__(
                                                        ':count progress logs',
                                                        {
                                                            count:
                                                                request.room_maintenance_request_logs_count ??
                                                                0,
                                                        },
                                                    )}
                                                </p>
                                            )}
                                        </td>
                                        {canSeeAll && (
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {request.reported_by?.name ??
                                                    '—'}
                                            </td>
                                        )}
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatAttendanceDate(
                                                request.reported_at,
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <MaintenanceStatusBadge
                                                status={request.status}
                                            />
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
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
                                                                    maintenanceShow.url(
                                                                        request.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        {mayDelete(request) && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setDeleting(
                                                                            request,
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
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <ReportIssueModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                rooms={rooms}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Request')}
                description={__(
                    'Delete this maintenance request for ":room" and its photos? This cannot be undone.',
                    { room: deleting?.room?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

RoomMaintenanceIndex.layout = {
    breadcrumbs: [{ title: __('Room Maintenance'), href: maintenanceIndex() }],
};

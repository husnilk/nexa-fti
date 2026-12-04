import { Head, router } from '@inertiajs/react';
import {
    CircleAlert,
    CircleCheck,
    CircleX,
    Eye,
    Hammer,
    MoreHorizontal,
    Pencil,
    Plus,
    ShieldCheck,
    Trash2,
    Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import EquipmentMaintenanceRequestController from '@/actions/App/Http/Controllers/EquipmentMaintenanceRequestController';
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
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as maintenanceIndex,
    show as maintenanceShow,
} from '@/routes/equipment-maintenance-requests';
import type {
    EquipmentMaintenance,
    EquipmentMaintenancePriority,
    EquipmentMaintenanceStatus,
    MaintenanceEquipmentOption,
} from '@/types';
import {
    equipmentModelName,
    MaintenancePriorityBadge,
    maintenancePriorityLabels,
    MaintenanceStatusBadge,
    maintenanceStatusLabels,
} from './components/maintenance-utils';
import { ReportIssueModal } from './components/report-issue-modal';
import type { MaintenanceResponse } from './components/respond-modal';
import { RespondModal } from './components/respond-modal';

type PageProps = {
    requests: Paginated<EquipmentMaintenance>;
    summary: {
        open: number;
        in_progress: number;
        resolved: number;
        closed: number;
    };
    equipmentOptions: MaintenanceEquipmentOption[];
    canSeeAll: boolean;
    canReport: boolean;
    perPageOptions: number[];
    filters: {
        search: string;
        status: string;
        priority: string;
        per_page: number;
    };
};

const statusOptions = Object.keys(
    maintenanceStatusLabels,
) as EquipmentMaintenanceStatus[];

const priorityOptions = Object.keys(
    maintenancePriorityLabels,
) as EquipmentMaintenancePriority[];

export default function EquipmentMaintenanceIndex({
    requests,
    summary,
    equipmentOptions,
    canSeeAll,
    canReport,
    perPageOptions,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';
    const priority = filters.priority || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EquipmentMaintenance | null>(null);
    const [responding, setResponding] = useState<{
        request: EquipmentMaintenance;
        response: MaintenanceResponse;
    } | null>(null);
    const [respondKey, setRespondKey] = useState(0);
    const [deleting, setDeleting] = useState<EquipmentMaintenance | null>(null);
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
                priority:
                    next.priority && next.priority !== 'all'
                        ? next.priority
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

    function openForm(request: EquipmentMaintenance | null): void {
        setEditing(request);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function openRespond(
        request: EquipmentMaintenance,
        response: MaintenanceResponse,
    ): void {
        setRespondKey((key) => key + 1);
        setResponding({ request, response });
    }

    function verify(request: EquipmentMaintenance): void {
        router.post(
            EquipmentMaintenanceRequestController.verify.url(request.id),
            {},
            { preserveScroll: true },
        );
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(
            EquipmentMaintenanceRequestController.destroy.url(deleting.id),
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
        currentSearch !== '' || status !== 'all' || priority !== 'all';
    const columnCount = canSeeAll ? 7 : 6;

    return (
        <>
            <Head title={__('Equipment Maintenance')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Equipment Maintenance')}
                    description={
                        canSeeAll
                            ? __(
                                  'Problems reported with equipment and the work done to fix them.',
                              )
                            : __(
                                  'Problems you reported with equipment and the work done to fix them.',
                              )
                    }
                    icon={<Wrench />}
                    actions={
                        canReport && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Report Issue')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Open')}
                        icon={<CircleAlert className="size-5" />}
                        value={summary.open}
                        hint={__('Waiting for a response')}
                    />
                    <Stat
                        label={__('In Progress')}
                        icon={<Hammer className="size-5" />}
                        value={summary.in_progress}
                        hint={__('Being worked on')}
                    />
                    <Stat
                        label={__('Resolved')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.resolved}
                        hint={__('Waiting for the reporter to verify')}
                    />
                    <Stat
                        label={__('Closed')}
                        icon={<ShieldCheck className="size-5" />}
                        value={summary.closed}
                        hint={__('Verified by the reporter')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search problem, equipment or reporter...',
                                )}
                            />
                            <Select
                                value={priority}
                                onValueChange={(value) =>
                                    applyFilters({ priority: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-40 bg-background"
                                    aria-label={__('Priority')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Priorities')}
                                    </SelectItem>
                                    {priorityOptions.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {__(
                                                maintenancePriorityLabels[
                                                    option
                                                ],
                                            )}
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
                    <table className="w-full min-w-[960px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Equipment')}</th>
                                <th className="px-6 py-3">{__('Issue')}</th>
                                {canSeeAll && (
                                    <th className="px-6 py-3">
                                        {__('Reported By')}
                                    </th>
                                )}
                                <th className="px-6 py-3">
                                    {__('Date Reported')}
                                </th>
                                <th className="px-6 py-3">{__('Priority')}</th>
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
                                                !isFiltered &&
                                                canReport && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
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
                                                {equipmentModelName(
                                                    request.equipment,
                                                ) ??
                                                    request.equipment
                                                        ?.equipment_number ??
                                                    '—'}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {
                                                    request.equipment
                                                        ?.equipment_number
                                                }
                                            </p>
                                        </td>
                                        <td className="max-w-96 px-6 py-4">
                                            <p className="line-clamp-2 text-foreground">
                                                {request.problem_description}
                                            </p>
                                            {(request.equipment_maintenance_activities_count ??
                                                0) > 0 && (
                                                <p className="text-xs text-muted-foreground">
                                                    {__(
                                                        ':count progress logs',
                                                        {
                                                            count:
                                                                request.equipment_maintenance_activities_count ??
                                                                0,
                                                        },
                                                    )}
                                                </p>
                                            )}
                                        </td>
                                        {canSeeAll && (
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {request.reported_by_employee
                                                    ?.name ?? '—'}
                                            </td>
                                        )}
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatAttendanceDate(
                                                request.report_date,
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <MaintenancePriorityBadge
                                                priority={request.priority}
                                            />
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
                                                        className="w-52"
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
                                                        {request.can
                                                            ?.update && (
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    openForm(
                                                                        request,
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Pencil className="size-4" />
                                                                {__('Edit')}
                                                            </DropdownMenuItem>
                                                        )}
                                                        {request.can
                                                            ?.respond && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        openRespond(
                                                                            request,
                                                                            'in_progress',
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <Hammer className="size-4" />
                                                                    {__(
                                                                        'Start Maintenance',
                                                                    )}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        openRespond(
                                                                            request,
                                                                            'rejected',
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <CircleX className="size-4" />
                                                                    {__(
                                                                        'Reject Request',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                        {request.can
                                                            ?.verify && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        verify(
                                                                            request,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <ShieldCheck className="size-4" />
                                                                    {__(
                                                                        'Verify & Close',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                        {request.can
                                                            ?.delete && (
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
                equipmentOptions={equipmentOptions}
                maintenanceRequest={editing}
            />

            <RespondModal
                key={`respond-${respondKey}`}
                response={responding?.response ?? null}
                onOpenChange={(open) => !open && setResponding(null)}
                requestId={responding?.request.id ?? ''}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Request')}
                description={__(
                    'Delete this maintenance request for ":equipment" with its work log and photo? This cannot be undone.',
                    {
                        equipment: deleting?.equipment?.equipment_number ?? '',
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

EquipmentMaintenanceIndex.layout = {
    breadcrumbs: [
        { title: __('Equipment Maintenance'), href: maintenanceIndex() },
    ],
};

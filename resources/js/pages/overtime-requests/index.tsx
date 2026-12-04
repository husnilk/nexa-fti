import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    BadgeCheck,
    ChartColumn,
    CircleX,
    Clock,
    Eye,
    Hourglass,
    MoreHorizontal,
    Plus,
    Timer,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import OvertimeRequestController from '@/actions/App/Http/Controllers/Hr/OvertimeRequestController';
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
import {
    RequestStatusBadge,
    requestStatusLabels,
} from '@/components/request-status-badge';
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
import {
    formatAttendanceDate,
    timeOf,
} from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as overtimeReportsIndex } from '@/routes/overtime-reports';
import {
    index as overtimeRequestsIndex,
    show as overtimeRequestShow,
} from '@/routes/overtime-requests';
import type { Auth, OvertimeRequest, OvertimeStatus } from '@/types';
import type { EmployeeOption } from './components/overtime-request-form-modal';
import { OvertimeRequestFormModal } from './components/overtime-request-form-modal';

type PageProps = {
    auth: Auth;
    overtimeRequests: Paginated<OvertimeRequest>;
    summary: {
        pending: number;
        approved: number;
        completed: number;
        rejected: number;
    };
    employees: EmployeeOption[];
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

const statusOptions: OvertimeStatus[] = [
    'draft',
    'pending',
    'approved',
    'rejected',
    'completed',
    'cancelled',
];

export default function OvertimeRequestIndex({
    overtimeRequests,
    summary,
    employees,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = can(auth, 'overtime.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleting, setDeleting] = useState<OvertimeRequest | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            overtimeRequestsIndex(),
            {
                search: next.search || undefined,
                status:
                    next.status && next.status !== 'all'
                        ? next.status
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

    function openForm(): void {
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(OvertimeRequestController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeleting(null),
        });
    }

    const isFiltered = currentSearch !== '' || status !== 'all';

    return (
        <>
            <Head title={__('Overtime Requests')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<Clock />}
                    title={__('Overtime Requests')}
                    description={__(
                        'Manage employee overtime requests and their approval.',
                    )}
                    actions={
                        canManage && (
                            <>
                                <Button
                                    variant="outline"
                                    asChild
                                    className="gap-2"
                                >
                                    <Link href={overtimeReportsIndex()}>
                                        <ChartColumn className="size-4" />
                                        {__('Overtime Report')}
                                    </Link>
                                </Button>
                                <Button
                                    onClick={openForm}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('New Request')}
                                </Button>
                            </>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Pending')}
                        icon={<Hourglass className="size-5" />}
                        value={summary.pending}
                        hint={__('Waiting for approval')}
                    />
                    <Stat
                        label={__('Approved')}
                        icon={<BadgeCheck className="size-5" />}
                        value={summary.approved}
                    />
                    <Stat
                        label={__('Completed')}
                        icon={<Timer className="size-5" />}
                        value={summary.completed}
                    />
                    <Stat
                        label={__('Rejected')}
                        icon={<CircleX className="size-5" />}
                        value={summary.rejected}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search number, title or requester...',
                                )}
                            />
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
                                            {__(requestStatusLabels[option])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={overtimeRequests}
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
                                <th className="px-6 py-3">{__('Request')}</th>
                                <th className="px-6 py-3">
                                    {__('Requested By')}
                                </th>
                                <th className="px-6 py-3">{__('Schedule')}</th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('Members')}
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
                            {overtimeRequests.data.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={<Timer className="size-6" />}
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No overtime requests match the filters',
                                                      )
                                                    : __(
                                                          'No overtime requests yet',
                                                      )
                                            }
                                            action={
                                                canManage &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={openForm}
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('New Request')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                overtimeRequests.data.map((request) => (
                                    <tr
                                        key={request.id}
                                        onClick={() =>
                                            router.visit(
                                                overtimeRequestShow.url(
                                                    request.id,
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <p className="truncate font-medium text-foreground">
                                                {request.title}
                                            </p>
                                            <p className="truncate font-mono text-xs text-muted-foreground">
                                                {request.request_number}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4 text-foreground">
                                            {request.requester?.name ?? '—'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <p className="text-foreground tabular-nums">
                                                {formatAttendanceDate(
                                                    request.request_date,
                                                )}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground tabular-nums">
                                                {timeOf(
                                                    request.planned_start_time,
                                                )}
                                                {' – '}
                                                {timeOf(
                                                    request.planned_end_time,
                                                )}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {request.members_count ?? 0}
                                        </td>
                                        <td className="px-6 py-4">
                                            <RequestStatusBadge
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
                                                                    overtimeRequestShow.url(
                                                                        request.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        {canManage && (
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

            <OvertimeRequestFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                employees={employees}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Overtime Request')}
                description={__(
                    'Delete the overtime request ":number"? Its members and approval log are removed too. This cannot be undone.',
                    { number: deleting?.request_number ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

OvertimeRequestIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Overtime Requests'), href: overtimeRequestsIndex() },
    ],
};

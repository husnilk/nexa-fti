import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CalendarCheck,
    CalendarClock,
    CalendarX,
    ClipboardList,
    Eye,
    FileDown,
    FileText,
    MoreHorizontal,
    Plane,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import LeaveRequestController from '@/actions/App/Http/Controllers/Hr/LeaveRequestController';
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
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { isDeletable } from '@/pages/leave-requests/components/leave-request-details';
import {
    index as leaveRequestsIndex,
    pdf as leaveRequestPdf,
    show as leaveRequestShow,
} from '@/routes/leave-requests';
import { index as leaveTypesIndex } from '@/routes/leave-types';
import type { Auth, LeaveRequest, LeaveStatus } from '@/types';
import type { EmployeeOption } from './components/leave-request-form-modal';
import { LeaveRequestFormModal } from './components/leave-request-form-modal';

type PageProps = {
    auth: Auth;
    leaveRequests: Paginated<LeaveRequest>;
    summary: {
        pending: number;
        approved: number;
        rejected: number;
        on_leave_today: number;
    };
    leaveTypes: { id: number; name: string }[];
    employees: EmployeeOption[];
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

const statusOptions: LeaveStatus[] = [
    'pending',
    'approved',
    'rejected',
    'postponed',
    'cancelled',
];

export default function LeaveRequestIndex({
    leaveRequests,
    summary,
    leaveTypes,
    employees,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const getInitials = useInitials();
    const canManage = can(auth, 'leave.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleting, setDeleting] = useState<LeaveRequest | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            leaveRequestsIndex(),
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

        router.delete(LeaveRequestController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeleting(null),
        });
    }

    const isFiltered = currentSearch !== '' || status !== 'all';

    return (
        <>
            <Head title={__('Leave Requests')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<FileText />}
                    title={__('Leave Requests')}
                    description={__(
                        'Manage employee leave requests and approvals workflow.',
                    )}
                    actions={
                        <>
                            {can(auth, 'leave.view') && (
                                <Button
                                    variant="outline"
                                    asChild
                                    className="cursor-pointer gap-2"
                                >
                                    <Link href={leaveTypesIndex()}>
                                        <ClipboardList className="size-4" />
                                        {__('Leave Types')}
                                    </Link>
                                </Button>
                            )}
                            {canManage && (
                                <Button
                                    onClick={openForm}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('New Request')}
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
                        hint={__('Waiting for approval')}
                    />
                    <Stat
                        label={__('Approved')}
                        icon={<CalendarCheck className="size-5" />}
                        value={summary.approved}
                    />
                    <Stat
                        label={__('On Leave Today')}
                        icon={<Plane className="size-5" />}
                        value={summary.on_leave_today}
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
                                placeholder={__(
                                    'Search employee or leave type...',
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
                            page={leaveRequests}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[860px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Employee')}</th>
                                <th className="px-6 py-3">
                                    {__('Leave Type')}
                                </th>
                                <th className="px-6 py-3">{__('Period')}</th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Days')}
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
                            {leaveRequests.data.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <CalendarClock className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No leave requests found matching the filters.',
                                                      )
                                                    : __(
                                                          'No leave requests yet',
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
                                leaveRequests.data.map((request) => (
                                    <tr
                                        key={request.id}
                                        onClick={() =>
                                            router.visit(
                                                leaveRequestShow.url(
                                                    request.id,
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="size-9">
                                                    <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                        {getInitials(
                                                            request.employee
                                                                ?.name ?? '',
                                                        )}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {request.employee?.name}
                                                    </p>
                                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                                        {
                                                            request.employee
                                                                ?.emp_number
                                                        }
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-foreground">
                                            {request.leave_type?.name ?? '—'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatAttendanceDate(
                                                request.start_date,
                                            )}
                                            {' – '}
                                            {formatAttendanceDate(
                                                request.end_date,
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {request.total_days}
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
                                                                    leaveRequestShow.url(
                                                                        request.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            asChild
                                                            className="cursor-pointer"
                                                        >
                                                            <a
                                                                href={leaveRequestPdf.url(
                                                                    request.id,
                                                                )}
                                                            >
                                                                <FileDown className="size-4" />
                                                                {__(
                                                                    'Download PDF',
                                                                )}
                                                            </a>
                                                        </DropdownMenuItem>
                                                        {canManage &&
                                                            isDeletable(
                                                                request,
                                                            ) && (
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

            <LeaveRequestFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                url={LeaveRequestController.store.url()}
                employees={employees}
                approvers={employees}
                leaveTypes={leaveTypes}
                description={__(
                    'Submit a new leave request for approval workflow.',
                )}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Leave Request')}
                description={__(
                    'Are you sure you want to delete this leave request for ":name"? This action cannot be undone.',
                    { name: deleting?.employee?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

LeaveRequestIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Leave Requests'), href: leaveRequestsIndex() },
    ],
};

import { Head, router } from '@inertiajs/react';
import {
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    CalendarX,
    Eye,
    FileText,
    MoreHorizontal,
    Plus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import PersonalLeaveRequestController from '@/actions/App/Http/Controllers/PersonalLeaveRequestController';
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
import { nextPendingApproval } from '@/pages/leave-requests/components/leave-request-details';
import type { EmployeeOption } from '@/pages/leave-requests/components/leave-request-form-modal';
import { LeaveRequestFormModal } from '@/pages/leave-requests/components/leave-request-form-modal';
import {
    index as personalLeaveIndex,
    show as personalLeaveShow,
} from '@/routes/personal-leave-requests';
import type { LeaveRequest, LeaveStatus } from '@/types';

type PageProps = {
    leaveRequests: Paginated<LeaveRequest>;
    summary: {
        pending: number;
        approved: number;
        rejected: number;
        days_taken_this_year: number;
    };
    leaveTypes: { id: number; name: string }[];
    approvers: EmployeeOption[];
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

const statusOptions: LeaveStatus[] = [
    'pending',
    'approved',
    'rejected',
    'cancelled',
];

export default function PersonalLeaveRequestIndex({
    leaveRequests,
    summary,
    leaveTypes,
    approvers,
    perPageOptions,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            personalLeaveIndex(),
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

    const isFiltered = currentSearch !== '' || status !== 'all';

    return (
        <>
            <Head title={__('My Leave Requests')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('My Leave Requests')}
                    description={__(
                        'Track and manage your personal leave requests.',
                    )}
                    icon={<FileText />}
                    actions={
                        <Button
                            onClick={openForm}
                            className="cursor-pointer gap-2"
                        >
                            <Plus className="size-4" />
                            {__('New Request')}
                        </Button>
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
                        label={__('Rejected')}
                        icon={<CalendarX className="size-5" />}
                        value={summary.rejected}
                    />
                    <Stat
                        label={__('Days Taken')}
                        icon={<CalendarDays className="size-5" />}
                        value={summary.days_taken_this_year}
                        hint={__('Approved leave this year')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search by type or reason...')}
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
                                <th className="px-6 py-3">
                                    {__('Leave Type')}
                                </th>
                                <th className="px-6 py-3">{__('Period')}</th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Days')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Current Stage')}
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
                                leaveRequests.data.map((request) => {
                                    const nextApproval =
                                        nextPendingApproval(request);

                                    return (
                                        <tr
                                            key={request.id}
                                            onClick={() =>
                                                router.visit(
                                                    personalLeaveShow.url(
                                                        request.id,
                                                    ),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="max-w-80 px-6 py-4">
                                                <p className="truncate font-medium text-foreground">
                                                    {request.leave_type?.name ??
                                                        '—'}
                                                </p>
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {request.reason}
                                                </p>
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
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {nextApproval ? (
                                                    <>
                                                        <p className="text-xs font-medium tracking-wide uppercase">
                                                            {__(
                                                                'Level :level',
                                                                {
                                                                    level: nextApproval.level,
                                                                },
                                                            )}
                                                        </p>
                                                        <p className="truncate text-foreground">
                                                            {nextApproval
                                                                .approver
                                                                ?.name ??
                                                                __(
                                                                    'Assigned Approver',
                                                                )}
                                                        </p>
                                                    </>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <RequestStatusBadge
                                                    status={request.status}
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
                                                                        personalLeaveShow.url(
                                                                            request.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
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

            <LeaveRequestFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                url={PersonalLeaveRequestController.store.url()}
                approvers={approvers}
                leaveTypes={leaveTypes}
                description={__('Submit a new leave request for approval.')}
            />
        </>
    );
}

PersonalLeaveRequestIndex.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('My Leave Requests'), href: personalLeaveIndex() },
    ],
};

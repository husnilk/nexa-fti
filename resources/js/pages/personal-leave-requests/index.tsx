import { Head, Link, router } from '@inertiajs/react';
import {
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    CalendarX,
    Eye,
    FileDown,
    FileText,
    MoreHorizontal,
    Pencil,
    Plus,
    XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { nextPendingApproval } from '@/pages/leave-requests/components/leave-request-details';
import { CancelLeaveRequestDialog } from '@/pages/personal-leave-requests/components/cancel-leave-request-dialog';
import {
    create as personalLeaveCreate,
    edit as personalLeaveEdit,
    index as personalLeaveIndex,
    pdf as personalLeavePdf,
    show as personalLeaveShow,
} from '@/routes/personal-leave-requests';
import type { LeaveRequest, LeaveStatus } from '@/types';

type PageProps = {
    leaveRequests: Paginated<LeaveRequest>;
    summary: {
        draft: number;
        pending: number;
        approved: number;
        rejected: number;
        days_taken_this_year: number;
    };
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

const statusOptions: LeaveStatus[] = [
    'draft',
    'pending',
    'approved',
    'rejected',
    'postponed',
    'cancelled',
];

export default function PersonalLeaveRequestIndex({
    leaveRequests,
    summary,
    perPageOptions,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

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
                        <Button asChild className="gap-2">
                            <Link href={personalLeaveCreate()}>
                                <Plus className="size-4" />
                                {__('New Request')}
                            </Link>
                        </Button>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Pending')}
                        icon={<CalendarClock className="size-5" />}
                        value={summary.pending}
                        hint={
                            summary.draft > 0
                                ? __('Waiting for approval · :count drafts', {
                                      count: summary.draft,
                                  })
                                : __('Waiting for approval')
                        }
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
                                                        asChild
                                                        className="gap-2"
                                                    >
                                                        <Link
                                                            href={personalLeaveCreate()}
                                                        >
                                                            <Plus className="size-4" />
                                                            {__('New Request')}
                                                        </Link>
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
                                                            <DropdownMenuItem
                                                                asChild
                                                                className="cursor-pointer"
                                                            >
                                                                <a
                                                                    href={personalLeavePdf.url(
                                                                        request.id,
                                                                    )}
                                                                >
                                                                    <FileDown className="size-4" />
                                                                    {__(
                                                                        'Download PDF',
                                                                    )}
                                                                </a>
                                                            </DropdownMenuItem>
                                                            {request.can
                                                                ?.edit && (
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        router.visit(
                                                                            personalLeaveEdit.url(
                                                                                request.id,
                                                                            ),
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <Pencil className="size-4" />
                                                                    {request.status ===
                                                                    'draft'
                                                                        ? __(
                                                                              'Continue Draft',
                                                                          )
                                                                        : __(
                                                                              'Edit',
                                                                          )}
                                                                </DropdownMenuItem>
                                                            )}
                                                            {request.can
                                                                ?.cancel && (
                                                                <>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            setCancelling(
                                                                                request,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <XCircle className="size-4" />
                                                                        {__(
                                                                            'Cancel Request',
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

            <CancelLeaveRequestDialog
                leaveRequestId={cancelling?.id ?? null}
                isDraft={cancelling?.status === 'draft'}
                onClose={() => setCancelling(null)}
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

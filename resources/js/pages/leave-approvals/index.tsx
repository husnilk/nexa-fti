import { Head, router } from '@inertiajs/react';
import {
    CalendarClock,
    CalendarCog,
    CircleCheck,
    CircleX,
    ClipboardCheck,
    Eye,
    Inbox,
    ListChecks,
    MoreHorizontal,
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
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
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
import {
    isMyTurn,
    myApproval,
} from '@/pages/leave-approvals/components/approval-utils';
import type { LeaveDecision } from '@/pages/leave-approvals/components/leave-decision-dialog';
import { LeaveDecisionDialog } from '@/pages/leave-approvals/components/leave-decision-dialog';
import {
    index as leaveApprovalsIndex,
    show as leaveApprovalShow,
} from '@/routes/leave-approvals';
import type { LeaveRequest } from '@/types';

type Scope = 'awaiting' | 'all';

type PageProps = {
    leaveRequests: Paginated<LeaveRequest>;
    summary: {
        awaiting: number;
        approved: number;
        rejected: number;
        postponed: number;
        assigned: number;
    };
    currentEmployeeId: string;
    perPageOptions: number[];
    filters: { search: string; scope: Scope; per_page: number };
};

export default function LeaveApprovalIndex({
    leaveRequests,
    summary,
    currentEmployeeId,
    perPageOptions,
    filters,
}: PageProps) {
    const getInitials = useInitials();

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';

    const [deciding, setDeciding] = useState<{
        request: LeaveRequest;
        decision: LeaveDecision;
    } | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            leaveApprovalsIndex(),
            {
                search: next.search || undefined,
                scope: next.scope === 'awaiting' ? undefined : next.scope,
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

    function decide(request: LeaveRequest, decision: LeaveDecision): void {
        setDecisionKey((key) => key + 1);
        setDeciding({ request, decision });
    }

    const isAwaiting = filters.scope === 'awaiting';
    const decidingLevel = deciding
        ? myApproval(deciding.request, currentEmployeeId)?.level
        : undefined;

    return (
        <>
            <Head title={__('Leave Approvals')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Leave Approvals')}
                    description={__(
                        'Review and process leave requests assigned to you.',
                    )}
                    icon={<ClipboardCheck />}
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Awaiting My Action')}
                        icon={<Inbox className="size-5" />}
                        value={summary.awaiting}
                    />
                    <Stat
                        label={__('Approved by Me')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.approved}
                    />
                    <Stat
                        label={__('Rejected by Me')}
                        icon={<CircleX className="size-5" />}
                        value={summary.rejected}
                        hint={
                            summary.postponed > 0
                                ? __(':count postponed', {
                                      count: summary.postponed,
                                  })
                                : undefined
                        }
                    />
                    <Stat
                        label={__('All Assigned')}
                        icon={<ListChecks className="size-5" />}
                        value={summary.assigned}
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
                                value={filters.scope}
                                onValueChange={(value) =>
                                    applyFilters({ scope: value as Scope })
                                }
                            >
                                <SelectTrigger
                                    className="w-52 bg-background"
                                    aria-label={__('Show')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="awaiting">
                                        {__('Awaiting My Action')}
                                    </SelectItem>
                                    <SelectItem value="all">
                                        {__('All Assigned Requests')}
                                    </SelectItem>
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
                    <table className="w-full min-w-[920px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Employee')}</th>
                                <th className="px-6 py-3">
                                    {__('Leave Type')}
                                </th>
                                <th className="px-6 py-3">{__('Period')}</th>
                                <th className="w-20 px-6 py-3 text-right">
                                    {__('Days')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Your Stage')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Overall Status')}
                                </th>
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
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={
                                                <ClipboardCheck className="size-6" />
                                            }
                                            title={
                                                currentSearch
                                                    ? __(
                                                          'No leave requests found matching the filters.',
                                                      )
                                                    : isAwaiting
                                                      ? __(
                                                            'Nothing is waiting for your approval',
                                                        )
                                                      : __(
                                                            'No leave requests are assigned to you',
                                                        )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                leaveRequests.data.map((request) => {
                                    const mine = myApproval(
                                        request,
                                        currentEmployeeId,
                                    );
                                    const myTurn = isMyTurn(
                                        request,
                                        currentEmployeeId,
                                    );

                                    return (
                                        <tr
                                            key={request.id}
                                            onClick={() =>
                                                router.visit(
                                                    leaveApprovalShow.url(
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
                                                                    ?.name ??
                                                                    '',
                                                            )}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div className="min-w-0">
                                                        <p className="truncate font-medium text-foreground">
                                                            {
                                                                request.employee
                                                                    ?.name
                                                            }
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
                                                {request.leave_type?.name ??
                                                    '—'}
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
                                                {mine ? (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                                            {__(
                                                                'Level :level',
                                                                {
                                                                    level: mine.level,
                                                                },
                                                            )}
                                                        </span>
                                                        {myTurn ? (
                                                            <Badge className="font-medium">
                                                                {__(
                                                                    'Your Turn',
                                                                )}
                                                            </Badge>
                                                        ) : (
                                                            <RequestStatusBadge
                                                                status={
                                                                    mine.status
                                                                }
                                                            />
                                                        )}
                                                    </div>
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
                                                                        leaveApprovalShow.url(
                                                                            request.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {myTurn && (
                                                                <>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            decide(
                                                                                request,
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
                                                                                request,
                                                                                'modify',
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <CalendarCog className="size-4" />
                                                                        {__(
                                                                            'Modify',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            decide(
                                                                                request,
                                                                                'postpone',
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <CalendarClock className="size-4" />
                                                                        {__(
                                                                            'Postpone',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            decide(
                                                                                request,
                                                                                'reject',
                                                                            )
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <CircleX className="size-4" />
                                                                        {__(
                                                                            'Reject',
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

            <LeaveDecisionDialog
                key={decisionKey}
                leaveRequest={deciding?.request ?? null}
                decision={deciding?.decision ?? 'approve'}
                onOpenChange={(open) => !open && setDeciding(null)}
                description={__(
                    ':name · :type · Acting as Level :level Approver',
                    {
                        name: deciding?.request.employee?.name ?? '',
                        type: deciding?.request.leave_type?.name ?? '',
                        level: decidingLevel ?? '',
                    },
                )}
            />
        </>
    );
}

LeaveApprovalIndex.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('Leave Approvals'), href: leaveApprovalsIndex() },
    ],
};

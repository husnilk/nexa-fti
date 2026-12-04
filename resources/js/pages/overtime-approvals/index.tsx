import { Head, router } from '@inertiajs/react';
import {
    CircleCheck,
    CircleX,
    ClipboardCheck,
    Eye,
    Inbox,
    MoreHorizontal,
    Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import OvertimeApprovalController from '@/actions/App/Http/Controllers/OvertimeApprovalController';
import type { ApprovalDecision } from '@/components/approval-decision-dialog';
import { ApprovalDecisionDialog } from '@/components/approval-decision-dialog';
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
import {
    formatAttendanceDate,
    timeOf,
} from '@/pages/employee-attendances/components/attendance-utils';
import {
    index as overtimeApprovalsIndex,
    show as overtimeApprovalShow,
} from '@/routes/overtime-approvals';
import type { OvertimeRequest } from '@/types';

type StatusFilter = 'pending' | 'approved' | 'rejected' | 'completed' | 'all';

type PageProps = {
    overtimeRequests: Paginated<OvertimeRequest>;
    summary: {
        pending: number;
        approved: number;
        rejected: number;
        completed: number;
    };
    perPageOptions: number[];
    filters: { search: string; status: StatusFilter; per_page: number };
};

export default function OvertimeApprovalIndex({
    overtimeRequests,
    summary,
    perPageOptions,
    filters,
}: PageProps) {
    const getInitials = useInitials();

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';

    const [deciding, setDeciding] = useState<{
        request: OvertimeRequest;
        decision: ApprovalDecision;
    } | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            overtimeApprovalsIndex(),
            {
                search: next.search || undefined,
                status: next.status === 'pending' ? undefined : next.status,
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

    function decide(
        request: OvertimeRequest,
        decision: ApprovalDecision,
    ): void {
        setDecisionKey((key) => key + 1);
        setDeciding({ request, decision });
    }

    const isAwaiting = filters.status === 'pending';

    return (
        <>
            <Head title={__('Overtime Approvals')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Overtime Approvals')}
                    description={__(
                        "Overtime requests you approve as the requester's supervisor or as the final approver.",
                    )}
                    icon={<ClipboardCheck />}
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Awaiting Your Decision')}
                        icon={<Inbox className="size-5" />}
                        value={summary.pending}
                    />
                    <Stat
                        label={__('Approved')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.approved}
                        hint={__('Waiting for reports')}
                    />
                    <Stat
                        label={__('Rejected')}
                        icon={<CircleX className="size-5" />}
                        value={summary.rejected}
                    />
                    <Stat
                        label={__('Completed')}
                        icon={<Timer className="size-5" />}
                        value={summary.completed}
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
                                value={filters.status}
                                onValueChange={(value) =>
                                    applyFilters({
                                        status: value as StatusFilter,
                                    })
                                }
                            >
                                <SelectTrigger
                                    className="w-52 bg-background"
                                    aria-label={__('Show')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="pending">
                                        {__('Awaiting Your Decision')}
                                    </SelectItem>
                                    <SelectItem value="approved">
                                        {__('Approved')}
                                    </SelectItem>
                                    <SelectItem value="rejected">
                                        {__('Rejected')}
                                    </SelectItem>
                                    <SelectItem value="completed">
                                        {__('Completed')}
                                    </SelectItem>
                                    <SelectItem value="all">
                                        {__('All Assigned to Me')}
                                    </SelectItem>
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
                    <table className="w-full min-w-[920px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">
                                    {__('Requested By')}
                                </th>
                                <th className="px-6 py-3">{__('Request')}</th>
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
                                            icon={
                                                <ClipboardCheck className="size-6" />
                                            }
                                            title={
                                                currentSearch
                                                    ? __(
                                                          'No overtime requests found matching the filters.',
                                                      )
                                                    : isAwaiting
                                                      ? __(
                                                            'Nothing is waiting for your approval',
                                                        )
                                                      : __(
                                                            'No overtime requests found.',
                                                        )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                overtimeRequests.data.map((request) => {
                                    const canDecide =
                                        request.can_decide === true;

                                    return (
                                        <tr
                                            key={request.id}
                                            onClick={() =>
                                                router.visit(
                                                    overtimeApprovalShow.url(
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
                                                                request
                                                                    .requester
                                                                    ?.name ??
                                                                    '',
                                                            )}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div className="min-w-0">
                                                        <p className="truncate font-medium text-foreground">
                                                            {request.requester
                                                                ?.name ?? '—'}
                                                        </p>
                                                        <p className="truncate font-mono text-xs text-muted-foreground">
                                                            {
                                                                request
                                                                    .requester
                                                                    ?.emp_number
                                                            }
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="max-w-80 px-6 py-4">
                                                <p className="truncate font-medium text-foreground">
                                                    {request.title}
                                                </p>
                                                <p className="truncate font-mono text-xs text-muted-foreground">
                                                    {request.request_number}
                                                </p>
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
                                                                        overtimeApprovalShow.url(
                                                                            request.id,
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

            <ApprovalDecisionDialog
                key={decisionKey}
                decision={deciding?.decision ?? null}
                onOpenChange={(open) => !open && setDeciding(null)}
                url={
                    deciding
                        ? deciding.decision === 'reject'
                            ? OvertimeApprovalController.reject.url(
                                  deciding.request.id,
                              )
                            : OvertimeApprovalController.approve.url(
                                  deciding.request.id,
                              )
                        : ''
                }
                description={__(
                    'The decision is recorded under your name for ":number".',
                    { number: deciding?.request.request_number ?? '' },
                )}
            />
        </>
    );
}

OvertimeApprovalIndex.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('Overtime Approvals'), href: overtimeApprovalsIndex() },
    ],
};

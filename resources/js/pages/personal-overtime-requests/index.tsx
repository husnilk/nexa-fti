import { Head, Link, router } from '@inertiajs/react';
import {
    BadgeCheck,
    CircleX,
    Clock,
    Eye,
    Hourglass,
    MoreHorizontal,
    Pencil,
    Plus,
    Timer,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import PersonalOvertimeRequestController from '@/actions/App/Http/Controllers/PersonalOvertimeRequestController';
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
import { __ } from '@/lib/i18n';
import {
    formatAttendanceDate,
    timeOf,
} from '@/pages/employee-attendances/components/attendance-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    create as personalOvertimeCreate,
    edit as personalOvertimeEdit,
    index as personalOvertimeIndex,
    show as personalOvertimeShow,
} from '@/routes/personal-overtime-requests';
import type { OvertimeRequest, OvertimeStatus } from '@/types';

type PageProps = {
    overtimeRequests: Paginated<OvertimeRequest>;
    summary: {
        pending: number;
        approved: number;
        completed: number;
        rejected: number;
    };
    currentEmployeeId: string;
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

const statusOptions: OvertimeStatus[] = [
    'pending',
    'approved',
    'rejected',
    'completed',
    'cancelled',
];

export default function PersonalOvertimeRequestIndex({
    overtimeRequests,
    summary,
    currentEmployeeId,
    perPageOptions,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [cancelling, setCancelling] = useState<OvertimeRequest | null>(null);
    const [isCancelling, setIsCancelling] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            personalOvertimeIndex(),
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

    function confirmCancel(): void {
        if (!cancelling) {
            return;
        }

        router.delete(
            PersonalOvertimeRequestController.destroy.url(cancelling.id),
            {
                preserveScroll: true,
                onStart: () => setIsCancelling(true),
                onFinish: () => setIsCancelling(false),
                onSuccess: () => setCancelling(null),
            },
        );
    }

    const isFiltered = currentSearch !== '' || status !== 'all';

    const newRequestButton = (variant: 'default' | 'outline') => (
        <Button variant={variant} asChild className="cursor-pointer gap-2">
            <Link href={personalOvertimeCreate()}>
                <Plus className="size-4" />
                {__('New Request')}
            </Link>
        </Button>
    );

    return (
        <>
            <Head title={__('My Overtime Requests')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('My Overtime Requests')}
                    description={__(
                        'Submit and monitor your overtime requests, members, and approval status.',
                    )}
                    icon={<Clock />}
                    actions={newRequestButton('default')}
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
                        hint={__('Waiting for reports')}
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
                                    'Search by title, description or ID...',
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
                    <table className="w-full min-w-[860px] border-collapse text-left">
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
                                            icon={<Clock className="size-6" />}
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No overtime requests found matching the filters.',
                                                      )
                                                    : __(
                                                          'No overtime requests yet',
                                                      )
                                            }
                                            action={
                                                !isFiltered &&
                                                newRequestButton('outline')
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                overtimeRequests.data.map((request) => {
                                    const isMine =
                                        request.submitted_by ===
                                        currentEmployeeId;
                                    const canModify =
                                        isMine && request.status === 'pending';

                                    return (
                                        <tr
                                            key={request.id}
                                            onClick={() =>
                                                router.visit(
                                                    personalOvertimeShow.url(
                                                        request.id,
                                                    ),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="max-w-80 px-6 py-4">
                                                <p className="truncate font-medium text-foreground">
                                                    {request.title}
                                                </p>
                                                <p className="truncate font-mono text-xs text-muted-foreground">
                                                    {request.request_number}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-foreground">
                                                <span className="flex items-center gap-2">
                                                    {request.requester?.name ??
                                                        '—'}
                                                    {isMine && (
                                                        <Badge
                                                            variant="secondary"
                                                            className="font-normal"
                                                        >
                                                            {__('You')}
                                                        </Badge>
                                                    )}
                                                </span>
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
                                                                        personalOvertimeShow.url(
                                                                            request.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {canModify && (
                                                                <>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            router.visit(
                                                                                personalOvertimeEdit.url(
                                                                                    request.id,
                                                                                ),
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
                                                                            setCancelling(
                                                                                request,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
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

            <ConfirmDeleteDialog
                open={cancelling !== null}
                title={__('Cancel Overtime Request')}
                description={__(
                    'Are you sure you want to cancel and delete overtime request ":title"? This action cannot be undone.',
                    { title: cancelling?.title ?? '' },
                )}
                processing={isCancelling}
                onCancel={() => setCancelling(null)}
                onConfirm={confirmCancel}
            />
        </>
    );
}

PersonalOvertimeRequestIndex.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('My Overtime Requests'), href: personalOvertimeIndex() },
    ],
};

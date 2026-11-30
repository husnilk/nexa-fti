import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CircleCheck,
    CircleX,
    ClipboardList,
    Eye,
    Hourglass,
    MoreHorizontal,
    PackageCheck,
    PackageOpen,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import InventoryRequestController from '@/actions/App/Http/Controllers/Inventory/InventoryRequestController';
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
    formatQuantity,
    inventoryRequestStatusLabels,
    WorkflowStatusBadge,
} from '@/pages/inventory/procurements/components/workflow-utils';
import { index as issuesIndex } from '@/routes/inventory-issues';
import {
    index as requestsIndex,
    show as requestShow,
} from '@/routes/inventory-requests';
import type {
    Auth,
    InventoryItemOption,
    InventoryPerson,
    InventoryRequest,
    InventoryRequestStatus,
} from '@/types';
import { RequestFormModal } from './components/request-form-modal';

type PageProps = {
    auth: Auth;
    requests: Paginated<InventoryRequest>;
    summary: {
        total: number;
        pending: number;
        approved: number;
        rejected: number;
        fulfilled: number;
    };
    seesAll: boolean;
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
    itemOptions: InventoryItemOption[];
    employeeOptions: InventoryPerson[];
    actingEmployeeId: string | null;
};

const statuses = Object.keys(
    inventoryRequestStatusLabels,
) as InventoryRequestStatus[];

/** The items on a request as a short list, e.g. "Paper, Toner +2". */
function itemSummary(request: InventoryRequest): string {
    const names = (request.inventory_request_items ?? []).map(
        (line) => line.item?.name ?? line.item_name ?? __('Unknown'),
    );

    if (names.length <= 2) {
        return names.join(', ');
    }

    return `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
}

export default function RequestIndex({
    requests,
    summary,
    seesAll,
    perPageOptions,
    filters,
    itemOptions,
    employeeOptions,
    actingEmployeeId,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayApprove = can(auth, 'inventory.approval');
    const mayFile = can(auth, 'inventory.request') || mayApprove;
    const mayIssue = can(auth, 'inventory.issue');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    // Old links to the create page land here with ?create=1 and open the form.
    const [formOpen, setFormOpen] = useState(
        () =>
            mayFile &&
            typeof window !== 'undefined' &&
            new URLSearchParams(window.location.search).has('create'),
    );
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<InventoryRequest | null>(null);
    const [deleting, setDeleting] = useState<InventoryRequest | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deciding, setDeciding] = useState<{
        request: InventoryRequest;
        decision: ApprovalDecision;
    } | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            requestsIndex(),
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

    function openForm(request: InventoryRequest | null): void {
        setEditing(request);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    /** The requester and approvers may change a request while it is pending. */
    function mayChange(request: InventoryRequest): boolean {
        return (
            request.status === 'pending' &&
            (mayApprove ||
                (mayFile && request.employee_id === actingEmployeeId))
        );
    }

    function decide(request: InventoryRequest, decision: ApprovalDecision) {
        setDeciding({ request, decision });
        setDecisionKey((key) => key + 1);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(InventoryRequestController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered = currentSearch !== '' || status !== 'all';

    return (
        <>
            <Head title={__('Inventory Requests')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Inventory Requests')}
                    description={
                        seesAll
                            ? __(
                                  'Requests from staff for items held in the store, from approval to issue.',
                              )
                            : __(
                                  'Your requests for items held in the store, from approval to issue.',
                              )
                    }
                    icon={<ClipboardList />}
                    actions={
                        <>
                            {mayIssue && (
                                <Button
                                    variant="outline"
                                    asChild
                                    className="gap-2"
                                >
                                    <Link href={issuesIndex()}>
                                        <PackageOpen className="size-4" />
                                        {__('Issues')}
                                    </Link>
                                </Button>
                            )}
                            {mayFile && (
                                <Button
                                    onClick={() => openForm(null)}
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
                        label={
                            seesAll ? __('Total Requests') : __('My Requests')
                        }
                        icon={<ClipboardList className="size-5" />}
                        value={summary.total}
                        hint={__(':count rejected', {
                            count: summary.rejected,
                        })}
                    />
                    <Stat
                        label={__('Pending')}
                        icon={<Hourglass className="size-5" />}
                        value={summary.pending}
                        hint={__('Awaiting approval')}
                    />
                    <Stat
                        label={__('Approved')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.approved}
                        hint={__('Ready to issue')}
                    />
                    <Stat
                        label={__('Fulfilled')}
                        icon={<PackageCheck className="size-5" />}
                        value={summary.fulfilled}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search number, requester or item...',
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
                                    {statuses.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {__(
                                                inventoryRequestStatusLabels[
                                                    option
                                                ],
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
                                <th className="px-6 py-3">{__('Request')}</th>
                                <th className="px-6 py-3">
                                    {__('Requested By')}
                                </th>
                                <th className="px-6 py-3">{__('Items')}</th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('Quantity')}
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
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <ClipboardList className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No requests match the filters',
                                                      )
                                                    : __('No requests yet.')
                                            }
                                            action={
                                                mayFile &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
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
                                requests.data.map((request) => {
                                    const changeable = mayChange(request);
                                    const awaitingDecision =
                                        mayApprove &&
                                        request.status === 'pending';

                                    return (
                                        <tr
                                            key={request.id}
                                            onClick={() =>
                                                router.visit(
                                                    requestShow.url(request.id),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="px-6 py-4">
                                                <p className="font-mono font-medium text-foreground">
                                                    {request.request_number}
                                                </p>
                                                <p className="text-xs text-muted-foreground tabular-nums">
                                                    {formatAttendanceDate(
                                                        request.request_date,
                                                    )}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="font-medium text-foreground">
                                                    {request.employee?.name ??
                                                        '—'}
                                                </p>
                                                {request.employee
                                                    ?.emp_number && (
                                                    <p className="font-mono text-xs text-muted-foreground">
                                                        {
                                                            request.employee
                                                                .emp_number
                                                        }
                                                    </p>
                                                )}
                                            </td>
                                            <td className="max-w-72 px-6 py-4 text-muted-foreground">
                                                <p className="truncate">
                                                    {itemSummary(request)}
                                                </p>
                                                <p className="text-xs">
                                                    {__(':count lines', {
                                                        count:
                                                            request.inventory_request_items_count ??
                                                            0,
                                                    })}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {formatQuantity(
                                                    request.inventory_request_items_sum_quantity,
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <WorkflowStatusBadge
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
                                                            className="w-52"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    router.visit(
                                                                        requestShow.url(
                                                                            request.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {awaitingDecision && (
                                                                <>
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
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <CircleX className="size-4" />
                                                                        {__(
                                                                            'Reject',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                </>
                                                            )}
                                                            {changeable && (
                                                                <>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            openForm(
                                                                                request,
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
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <RequestFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                inventoryRequest={editing}
                itemOptions={itemOptions}
                employeeOptions={employeeOptions}
                actingEmployeeId={actingEmployeeId}
            />

            <ApprovalDecisionDialog
                key={decisionKey}
                decision={deciding?.decision ?? null}
                onOpenChange={(open) => !open && setDeciding(null)}
                url={
                    deciding
                        ? deciding.decision === 'approve'
                            ? InventoryRequestController.approve.url(
                                  deciding.request.id,
                              )
                            : InventoryRequestController.reject.url(
                                  deciding.request.id,
                              )
                        : ''
                }
                description={__('Request :number from :name', {
                    number: deciding?.request.request_number ?? '',
                    name: deciding?.request.employee?.name ?? '',
                })}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Request')}
                description={__(
                    'Delete request :number and its item lines? This cannot be undone.',
                    { number: deleting?.request_number ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

RequestIndex.layout = {
    breadcrumbs: [
        { title: __('Inventory'), href: '#' },
        { title: __('Inventory Requests'), href: requestsIndex() },
    ],
};

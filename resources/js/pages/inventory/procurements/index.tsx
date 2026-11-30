import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CircleCheck,
    CircleX,
    ClipboardCheck,
    Eye,
    FilePen,
    Hourglass,
    MoreHorizontal,
    Pencil,
    Plus,
    ShoppingCart,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import InventoryProcurementController from '@/actions/App/Http/Controllers/Inventory/InventoryProcurementController';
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
    index as procurementsIndex,
    show as procurementShow,
} from '@/routes/inventory-procurements';
import { index as receiptsIndex } from '@/routes/inventory-receipts';
import type {
    Auth,
    InventoryItemOption,
    InventoryPerson,
    InventoryProcurement,
    ProcurementStatus,
} from '@/types';
import { ProcurementFormModal } from './components/procurement-form-modal';
import {
    formatQuantity,
    isProcurementEditable,
    personOf,
    procurementStatusLabels,
    WorkflowStatusBadge,
} from './components/workflow-utils';

type PageProps = {
    auth: Auth;
    procurements: Paginated<InventoryProcurement>;
    summary: {
        total: number;
        draft: number;
        submitted: number;
        approved: number;
        rejected: number;
    };
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
    itemOptions: InventoryItemOption[];
    employeeOptions: InventoryPerson[];
    actingEmployeeId: string | null;
};

const statuses = Object.keys(procurementStatusLabels) as ProcurementStatus[];

/** The items on a procurement as a short list, e.g. "Paper, Toner +2". */
function itemSummary(procurement: InventoryProcurement): string {
    const names = (procurement.inventory_procurement_items ?? []).map(
        (line) => line.item?.name ?? line.item_name ?? __('Unknown'),
    );

    if (names.length <= 2) {
        return names.join(', ');
    }

    return `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
}

export default function ProcurementIndex({
    procurements,
    summary,
    perPageOptions,
    filters,
    itemOptions,
    employeeOptions,
    actingEmployeeId,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayFile = can(auth, 'inventory.procurement');
    const mayApprove = can(auth, 'inventory.approval');
    const mayReceive = can(auth, 'inventory.receipt');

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
    const [editing, setEditing] = useState<InventoryProcurement | null>(null);
    const [deleting, setDeleting] = useState<InventoryProcurement | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deciding, setDeciding] = useState<{
        procurement: InventoryProcurement;
        decision: ApprovalDecision;
    } | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            procurementsIndex(),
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

    function openForm(procurement: InventoryProcurement | null): void {
        setEditing(procurement);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function decide(
        procurement: InventoryProcurement,
        decision: ApprovalDecision,
    ): void {
        setDeciding({ procurement, decision });
        setDecisionKey((key) => key + 1);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(InventoryProcurementController.destroy.url(deleting.id), {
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
            <Head title={__('Procurements')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Procurements')}
                    description={__(
                        'Purchase requests for consumable stock, from draft through approval to receipt.',
                    )}
                    icon={<ShoppingCart />}
                    actions={
                        <>
                            {mayReceive && (
                                <Button
                                    variant="outline"
                                    asChild
                                    className="gap-2"
                                >
                                    <Link href={receiptsIndex()}>
                                        <ClipboardCheck className="size-4" />
                                        {__('Receipts')}
                                    </Link>
                                </Button>
                            )}
                            {mayFile && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('New Procurement')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Procurements')}
                        icon={<ShoppingCart className="size-5" />}
                        value={summary.total}
                        hint={__(':count drafts', { count: summary.draft })}
                    />
                    <Stat
                        label={__('Awaiting Approval')}
                        icon={<Hourglass className="size-5" />}
                        value={summary.submitted}
                    />
                    <Stat
                        label={__('Approved')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.approved}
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
                                    'Search number, title, preparer or item...',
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
                                                procurementStatusLabels[option],
                                            )}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={procurements}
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
                                <th className="px-6 py-3">
                                    {__('Procurement')}
                                </th>
                                <th className="px-6 py-3">{__('Items')}</th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('Quantity')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Prepared By')}
                                </th>
                                <th className="px-6 py-3">{__('Date')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {procurements.data.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={
                                                <ShoppingCart className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No procurements match the filters',
                                                      )
                                                    : __('No procurements yet.')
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
                                                        {__('New Procurement')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                procurements.data.map((procurement) => {
                                    const editable =
                                        isProcurementEditable(procurement);
                                    const awaitingDecision =
                                        procurement.status === 'submitted';
                                    const creator = personOf(
                                        procurement.created_by,
                                    );

                                    return (
                                        <tr
                                            key={procurement.id}
                                            onClick={() =>
                                                router.visit(
                                                    procurementShow.url(
                                                        procurement.id,
                                                    ),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="max-w-80 px-6 py-4">
                                                <p className="line-clamp-2 font-medium text-foreground">
                                                    {procurement.title}
                                                </p>
                                                <p className="font-mono text-xs text-muted-foreground">
                                                    {procurement.request_number}
                                                </p>
                                            </td>
                                            <td className="max-w-64 px-6 py-4 text-muted-foreground">
                                                <p className="truncate">
                                                    {itemSummary(procurement)}
                                                </p>
                                                <p className="text-xs">
                                                    {__(':count lines', {
                                                        count:
                                                            procurement.inventory_procurement_items_count ??
                                                            0,
                                                    })}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {formatQuantity(
                                                    procurement.inventory_procurement_items_sum_quantity,
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-foreground">
                                                {creator?.name ?? '—'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                                {formatAttendanceDate(
                                                    procurement.created_at,
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <WorkflowStatusBadge
                                                    status={procurement.status}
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
                                                                        procurementShow.url(
                                                                            procurement.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {mayApprove &&
                                                                awaitingDecision && (
                                                                    <>
                                                                        <DropdownMenuItem
                                                                            onSelect={() =>
                                                                                decide(
                                                                                    procurement,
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
                                                                                    procurement,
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
                                                            {mayFile &&
                                                                editable && (
                                                                    <>
                                                                        <DropdownMenuItem
                                                                            onSelect={() =>
                                                                                openForm(
                                                                                    procurement,
                                                                                )
                                                                            }
                                                                            className="cursor-pointer"
                                                                        >
                                                                            {procurement.status ===
                                                                            'draft' ? (
                                                                                <FilePen className="size-4" />
                                                                            ) : (
                                                                                <Pencil className="size-4" />
                                                                            )}
                                                                            {__(
                                                                                'Edit',
                                                                            )}
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuSeparator />
                                                                        <DropdownMenuItem
                                                                            onSelect={() =>
                                                                                setDeleting(
                                                                                    procurement,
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

            <ProcurementFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                procurement={editing}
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
                            ? InventoryProcurementController.approve.url(
                                  deciding.procurement.id,
                              )
                            : InventoryProcurementController.reject.url(
                                  deciding.procurement.id,
                              )
                        : ''
                }
                description={__('Procurement :number — :title', {
                    number: deciding?.procurement.request_number ?? '',
                    title: deciding?.procurement.title ?? '',
                })}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Procurement')}
                description={__(
                    'Delete the procurement ":title" and its item lines? This cannot be undone.',
                    { title: deleting?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

ProcurementIndex.layout = {
    breadcrumbs: [
        { title: __('Inventory'), href: '#' },
        { title: __('Procurements'), href: procurementsIndex() },
    ],
};

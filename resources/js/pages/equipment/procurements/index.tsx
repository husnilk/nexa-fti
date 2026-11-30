import { Head, Link, router } from '@inertiajs/react';
import {
    Ban,
    CircleCheck,
    CircleX,
    ClipboardCheck,
    Eye,
    Hourglass,
    MoreHorizontal,
    PackageCheck,
    Pencil,
    Plus,
    ShoppingBag,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import EquipmentProcurementController from '@/actions/App/Http/Controllers/EquipmentProcurementController';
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
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { formatRupiah } from '@/pages/research/components/academic-utils';
import {
    index as procurementsIndex,
    show as procurementShow,
} from '@/routes/equipment-procurements';
import {
    create as receiptCreate,
    index as receiptsIndex,
} from '@/routes/equipment-receipts';
import type {
    EquipmentProcurementRecord,
    ProcurementModelOption,
} from '@/types';
import { CancelProcurementDialog } from './components/cancel-procurement-dialog';
import { ProcurementFormModal } from './components/procurement-form-modal';
import {
    formatQuantity,
    isDeletable,
    isEditable,
    procurementStatuses,
} from './components/procurement-utils';

type PageProps = {
    procurements: Paginated<EquipmentProcurementRecord>;
    summary: {
        total: number;
        pending: number;
        approved: number;
        completed: number;
    };
    modelOptions: ProcurementModelOption[];
    canManage: boolean;
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

export default function EquipmentProcurementIndex({
    procurements,
    summary,
    modelOptions,
    canManage,
    perPageOptions,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EquipmentProcurementRecord | null>(
        null,
    );
    const [deciding, setDeciding] = useState<{
        procurement: EquipmentProcurementRecord;
        decision: ApprovalDecision;
    } | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);
    const [cancelling, setCancelling] =
        useState<EquipmentProcurementRecord | null>(null);
    const [isCancelling, setIsCancelling] = useState(false);
    const [deleting, setDeleting] = useState<EquipmentProcurementRecord | null>(
        null,
    );
    const [isDeleting, setIsDeleting] = useState(false);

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

    function openForm(procurement: EquipmentProcurementRecord | null): void {
        setEditing(procurement);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function decide(
        procurement: EquipmentProcurementRecord,
        decision: ApprovalDecision,
    ): void {
        setDeciding({ procurement, decision });
        setDecisionKey((key) => key + 1);
    }

    function confirmCancel(): void {
        if (!cancelling) {
            return;
        }

        router.post(
            EquipmentProcurementController.cancel.url(cancelling.id),
            {},
            {
                preserveScroll: true,
                onStart: () => setIsCancelling(true),
                onFinish: () => {
                    setIsCancelling(false);
                    setCancelling(null);
                },
            },
        );
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(EquipmentProcurementController.destroy.url(deleting.id), {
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
            <Head title={__('Equipment Procurements')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Equipment Procurements')}
                    description={__(
                        'Requests to buy equipment, from draft through approval to receipt.',
                    )}
                    icon={<ShoppingBag />}
                    actions={
                        <>
                            <Button variant="outline" asChild className="gap-2">
                                <Link href={receiptsIndex()}>
                                    <ClipboardCheck className="size-4" />
                                    {__('Receipts')}
                                </Link>
                            </Button>
                            {canManage && (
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
                        icon={<ShoppingBag className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Awaiting Approval')}
                        icon={<Hourglass className="size-5" />}
                        value={summary.pending}
                    />
                    <Stat
                        label={__('Approved')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.approved}
                        hint={__('Ready to be received')}
                    />
                    <Stat
                        label={__('Completed')}
                        icon={<PackageCheck className="size-5" />}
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
                                    'Search number, title, requester or model...',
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
                                    {procurementStatuses.map((option) => (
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
                            page={procurements}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[1000px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">
                                    {__('Procurement')}
                                </th>
                                <th className="px-6 py-3">{__('Items')}</th>
                                <th className="px-6 py-3 text-right">
                                    {__('Estimated total')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Requested By')}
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
                                                <ShoppingBag className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No procurements match the filters',
                                                      )
                                                    : __(
                                                          'No procurement requests found.',
                                                      )
                                            }
                                            action={
                                                !isFiltered &&
                                                canManage && (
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
                                    const lines =
                                        procurement.equipment_procurement_items ??
                                        [];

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
                                            <td className="max-w-72 px-6 py-4">
                                                <p className="truncate font-medium text-foreground">
                                                    {procurement.title}
                                                </p>
                                                <p className="font-mono text-xs text-muted-foreground">
                                                    {
                                                        procurement.procurement_number
                                                    }
                                                </p>
                                            </td>
                                            <td className="max-w-64 px-6 py-4">
                                                <p className="truncate text-foreground">
                                                    {lines
                                                        .slice(0, 2)
                                                        .map(
                                                            (line) => line.name,
                                                        )
                                                        .join(', ') || '—'}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {__(
                                                        ':lines lines · :units units',
                                                        {
                                                            lines: formatQuantity(
                                                                procurement.equipment_procurement_items_count,
                                                            ),
                                                            units: formatQuantity(
                                                                procurement.equipment_procurement_items_sum_quantity,
                                                            ),
                                                        },
                                                    )}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-right whitespace-nowrap text-foreground tabular-nums">
                                                {Number(
                                                    procurement.estimated_total,
                                                ) > 0
                                                    ? formatRupiah(
                                                          procurement.estimated_total ??
                                                              null,
                                                      )
                                                    : '—'}
                                            </td>
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {procurement.requester?.name ??
                                                    '—'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                                {formatAttendanceDate(
                                                    procurement.request_date,
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <RequestStatusBadge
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
                                                            className="w-48"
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
                                                            {canManage &&
                                                                isEditable(
                                                                    procurement,
                                                                ) && (
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            openForm(
                                                                                procurement,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                        {__(
                                                                            'Edit',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                )}
                                                            {canManage &&
                                                                procurement.status ===
                                                                    'pending' && (
                                                                    <>
                                                                        <DropdownMenuSeparator />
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
                                                            {canManage &&
                                                                procurement.status ===
                                                                    'approved' && (
                                                                    <>
                                                                        <DropdownMenuSeparator />
                                                                        <DropdownMenuItem
                                                                            onSelect={() =>
                                                                                router.visit(
                                                                                    receiptCreate.url(
                                                                                        {
                                                                                            query: {
                                                                                                equipment_procurement_id:
                                                                                                    procurement.id,
                                                                                            },
                                                                                        },
                                                                                    ),
                                                                                )
                                                                            }
                                                                            className="cursor-pointer"
                                                                        >
                                                                            <PackageCheck className="size-4" />
                                                                            {__(
                                                                                'Record Receipt',
                                                                            )}
                                                                        </DropdownMenuItem>
                                                                    </>
                                                                )}
                                                            {canManage &&
                                                                isDeletable(
                                                                    procurement,
                                                                ) && (
                                                                    <>
                                                                        <DropdownMenuSeparator />
                                                                        {isEditable(
                                                                            procurement,
                                                                        ) && (
                                                                            <DropdownMenuItem
                                                                                onSelect={() =>
                                                                                    setCancelling(
                                                                                        procurement,
                                                                                    )
                                                                                }
                                                                                className="cursor-pointer"
                                                                            >
                                                                                <Ban className="size-4" />
                                                                                {__(
                                                                                    'Cancel Procurement',
                                                                                )}
                                                                            </DropdownMenuItem>
                                                                        )}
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

            {canManage && (
                <ProcurementFormModal
                    key={formKey}
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    procurement={editing}
                    modelOptions={modelOptions}
                />
            )}

            <ApprovalDecisionDialog
                key={`decision-${decisionKey}`}
                decision={deciding?.decision ?? null}
                onOpenChange={(open) => !open && setDeciding(null)}
                url={
                    deciding
                        ? deciding.decision === 'approve'
                            ? EquipmentProcurementController.approve.url(
                                  deciding.procurement.id,
                              )
                            : EquipmentProcurementController.reject.url(
                                  deciding.procurement.id,
                              )
                        : ''
                }
                description={
                    deciding?.decision === 'reject'
                        ? __(
                              'Reject procurement :number? The requester will see your reason.',
                              {
                                  number:
                                      deciding?.procurement
                                          .procurement_number ?? '',
                              },
                          )
                        : __(
                              'Approve procurement :number so its equipment can be bought and received.',
                              {
                                  number:
                                      deciding?.procurement
                                          .procurement_number ?? '',
                              },
                          )
                }
            />

            <CancelProcurementDialog
                open={cancelling !== null}
                number={cancelling?.procurement_number ?? ''}
                processing={isCancelling}
                onClose={() => setCancelling(null)}
                onConfirm={confirmCancel}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Procurement')}
                description={__(
                    'Delete procurement :number and its item lines? This cannot be undone.',
                    { number: deleting?.procurement_number ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

EquipmentProcurementIndex.layout = {
    breadcrumbs: [
        { title: __('Equipment Procurements'), href: procurementsIndex() },
    ],
};

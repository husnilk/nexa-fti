import { Head, router } from '@inertiajs/react';
import {
    AlarmClock,
    CircleCheck,
    CircleX,
    Clock,
    Eye,
    HandHelping,
    MoreHorizontal,
    PackageCheck,
    Pencil,
    Plus,
    Trash2,
    Undo2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import EquipmentUsageApprovalController from '@/actions/App/Http/Controllers/EquipmentUsageApprovalController';
import EquipmentUsageController from '@/actions/App/Http/Controllers/EquipmentUsageController';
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
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as equipmentUsagesIndex,
    show as equipmentUsageShow,
} from '@/routes/equipment-usages';
import type {
    EquipmentLoan,
    EquipmentLoanStatus,
    EquipmentOption,
} from '@/types';
import {
    ConfirmActionDialog,
    equipmentTitle,
    formatPlannedDateTime,
    LoanStatusBadge,
    loanStatusLabels,
} from './components/equipment-flow-utils';
import { LoanFormModal } from './components/loan-form-modal';

type PageProps = {
    usages: Paginated<EquipmentLoan>;
    summary: {
        requested: number;
        on_loan: number;
        overdue: number;
        returned: number;
    };
    equipment: EquipmentOption[];
    canSeeAll: boolean;
    canBorrow: boolean;
    statuses: EquipmentLoanStatus[];
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

/** The `?create=1&equipment_id=` a "borrow this" link arrives with. */
function requestedFromLink(): { open: boolean; equipmentId: string } {
    if (typeof window === 'undefined') {
        return { open: false, equipmentId: '' };
    }

    const query = new URLSearchParams(window.location.search);

    return {
        open: query.has('create'),
        equipmentId: query.get('equipment_id') ?? '',
    };
}

export default function EquipmentUsagesIndex({
    usages,
    summary,
    equipment,
    canSeeAll,
    canBorrow,
    statuses,
    perPageOptions,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [fromLink] = useState(requestedFromLink);
    const [formOpen, setFormOpen] = useState(fromLink.open && canBorrow);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EquipmentLoan | null>(null);
    const [deciding, setDeciding] = useState<{
        loan: EquipmentLoan;
        decision: ApprovalDecision;
    } | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);
    const [returning, setReturning] = useState<EquipmentLoan | null>(null);
    const [isReturning, setIsReturning] = useState(false);
    const [deleting, setDeleting] = useState<EquipmentLoan | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            equipmentUsagesIndex(),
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

    function openForm(loan: EquipmentLoan | null): void {
        setEditing(loan);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function openDecision(loan: EquipmentLoan, decision: ApprovalDecision) {
        setDecisionKey((key) => key + 1);
        setDeciding({ loan, decision });
    }

    function confirmReturn(): void {
        if (!returning) {
            return;
        }

        router.post(
            EquipmentUsageController.return.url(returning.id),
            {},
            {
                preserveScroll: true,
                onStart: () => setIsReturning(true),
                onFinish: () => {
                    setIsReturning(false);
                    setReturning(null);
                },
            },
        );
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(EquipmentUsageController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered = currentSearch !== '' || status !== 'all';
    const columnCount = canSeeAll ? 6 : 5;
    // "approved" and "borrowed" both mean the equipment is out; offer one filter.
    const statusOptions = statuses.filter((option) => option !== 'borrowed');

    return (
        <>
            <Head title={__('Equipment Loans')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Equipment Loans')}
                    description={
                        canSeeAll
                            ? __(
                                  'Requests to borrow equipment, their approval and return.',
                              )
                            : __(
                                  'Your requests to borrow equipment and their status.',
                              )
                    }
                    icon={<HandHelping />}
                    actions={
                        canBorrow && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Request Loan')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Requested')}
                        icon={<Clock className="size-5" />}
                        value={summary.requested}
                        hint={__('Waiting for approval')}
                    />
                    <Stat
                        label={__('On Loan')}
                        icon={<HandHelping className="size-5" />}
                        value={summary.on_loan}
                        hint={__('Equipment currently out')}
                    />
                    <Stat
                        label={__('Overdue')}
                        icon={<AlarmClock className="size-5" />}
                        value={summary.overdue}
                        hint={__('Past the planned return')}
                    />
                    <Stat
                        label={__('Returned')}
                        icon={<PackageCheck className="size-5" />}
                        value={summary.returned}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={
                                    canSeeAll
                                        ? __(
                                              'Search equipment, purpose or borrower...',
                                          )
                                        : __('Search equipment or purpose...')
                                }
                            />
                            <Select
                                value={status}
                                onValueChange={(value) =>
                                    applyFilters({ status: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-44 bg-background"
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
                                            {__(loanStatusLabels[option])}
                                        </SelectItem>
                                    ))}
                                    <SelectItem value="overdue">
                                        {__('Overdue')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={usages}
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
                                <th className="px-6 py-3">{__('Equipment')}</th>
                                {canSeeAll && (
                                    <th className="px-6 py-3">
                                        {__('Borrower')}
                                    </th>
                                )}
                                <th className="px-6 py-3">
                                    {__('Planned Period')}
                                </th>
                                <th className="px-6 py-3">{__('Purpose')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {usages.data.length === 0 ? (
                                <tr>
                                    <td colSpan={columnCount}>
                                        <EmptyState
                                            icon={
                                                <HandHelping className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No loans match the filters',
                                                      )
                                                    : __(
                                                          'No equipment loans yet',
                                                      )
                                            }
                                            description={
                                                isFiltered
                                                    ? undefined
                                                    : __(
                                                          'Loan requests appear here once they are submitted.',
                                                      )
                                            }
                                            action={
                                                canBorrow &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Request Loan')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                usages.data.map((loan) => (
                                    <tr
                                        key={loan.id}
                                        onClick={() =>
                                            router.visit(
                                                equipmentUsageShow.url(loan.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <p className="font-medium text-foreground">
                                                {equipmentTitle(loan.equipment)}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {
                                                    loan.equipment
                                                        ?.equipment_number
                                                }
                                            </p>
                                        </td>
                                        {canSeeAll && (
                                            <td className="px-6 py-4 text-foreground">
                                                {loan.borrower?.name ?? '—'}
                                            </td>
                                        )}
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <p className="text-foreground tabular-nums">
                                                {formatPlannedDateTime(
                                                    loan.planned_start_date,
                                                )}
                                            </p>
                                            <p className="text-xs text-muted-foreground tabular-nums">
                                                {__('until :date', {
                                                    date: formatPlannedDateTime(
                                                        loan.planned_return_date,
                                                    ),
                                                })}
                                            </p>
                                        </td>
                                        <td className="max-w-72 px-6 py-4">
                                            <p className="line-clamp-2 text-muted-foreground">
                                                {loan.purpose || '—'}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <LoanStatusBadge
                                                status={loan.status}
                                                overdue={loan.is_overdue}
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
                                                        className="w-48"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                router.visit(
                                                                    equipmentUsageShow.url(
                                                                        loan.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        {loan.can.edit && (
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    openForm(
                                                                        loan,
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Pencil className="size-4" />
                                                                {__('Edit')}
                                                            </DropdownMenuItem>
                                                        )}
                                                        {loan.can.decide && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        openDecision(
                                                                            loan,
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
                                                                        openDecision(
                                                                            loan,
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
                                                        {loan.can.return && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setReturning(
                                                                            loan,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <Undo2 className="size-4" />
                                                                    {__(
                                                                        'Record Return',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                        {loan.can.delete && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setDeleting(
                                                                            loan,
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

            <LoanFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                loan={editing}
                equipment={
                    editing?.equipment &&
                    !equipment.some(
                        (option) => option.id === editing.equipment_id,
                    )
                        ? [
                              {
                                  id: editing.equipment.id,
                                  equipment_number:
                                      editing.equipment.equipment_number,
                                  serial_number:
                                      editing.equipment.serial_number,
                                  model: equipmentTitle(editing.equipment),
                              },
                              ...equipment,
                          ]
                        : equipment
                }
                initialEquipmentId={fromLink.equipmentId}
            />

            <ApprovalDecisionDialog
                key={decisionKey}
                decision={deciding?.decision ?? null}
                onOpenChange={(open) => !open && setDeciding(null)}
                url={
                    deciding
                        ? EquipmentUsageApprovalController[
                              deciding.decision
                          ].url(deciding.loan.id)
                        : ''
                }
                description={
                    deciding?.decision === 'reject'
                        ? __(
                              'Reject the loan of :equipment to :name. Tell them why.',
                              {
                                  equipment: equipmentTitle(
                                      deciding.loan.equipment,
                                  ),
                                  name: deciding.loan.borrower?.name ?? '',
                              },
                          )
                        : __(
                              'Approve the loan of :equipment to :name. The equipment is marked as in use.',
                              {
                                  equipment: equipmentTitle(
                                      deciding?.loan.equipment,
                                  ),
                                  name: deciding?.loan.borrower?.name ?? '',
                              },
                          )
                }
            />

            <ConfirmActionDialog
                open={returning !== null}
                title={__('Record Return')}
                description={__(
                    'Confirm that :equipment has been returned. It becomes available again.',
                    { equipment: equipmentTitle(returning?.equipment) },
                )}
                confirmLabel={__('Record Return')}
                icon={<Undo2 className="size-4" />}
                processing={isReturning}
                onCancel={() => setReturning(null)}
                onConfirm={confirmReturn}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Loan Request')}
                description={__(
                    'Delete the loan request for :equipment? This cannot be undone.',
                    { equipment: equipmentTitle(deleting?.equipment) },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

EquipmentUsagesIndex.layout = {
    breadcrumbs: [
        { title: __('Equipment Loans'), href: equipmentUsagesIndex() },
    ],
};

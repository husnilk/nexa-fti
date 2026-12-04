import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    CircleCheck,
    CircleX,
    ClipboardCheck,
    Hash,
    History,
    Package,
    Pencil,
    ShoppingCart,
    Trash2,
    UserRound,
} from 'lucide-react';
import { useState } from 'react';
import InventoryProcurementController from '@/actions/App/Http/Controllers/Inventory/InventoryProcurementController';
import type { ApprovalDecision } from '@/components/approval-decision-dialog';
import { ApprovalDecisionDialog } from '@/components/approval-decision-dialog';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as procurementsIndex } from '@/routes/inventory-procurements';
import { create as receiptCreate } from '@/routes/inventory-receipts';
import type {
    Auth,
    InventoryItemOption,
    InventoryPerson,
    InventoryProcurement,
} from '@/types';
import { DecisionHistory } from './components/decision-history';
import { ProcurementFormModal } from './components/procurement-form-modal';
import {
    formatDateTime,
    formatQuantity,
    isProcurementEditable,
    personOf,
    WorkflowStatusBadge,
} from './components/workflow-utils';

type PageProps = {
    auth: Auth;
    procurement: InventoryProcurement;
    itemOptions: InventoryItemOption[];
    employeeOptions: InventoryPerson[];
    actingEmployeeId: string | null;
};

export default function ProcurementShow({
    procurement,
    itemOptions,
    employeeOptions,
    actingEmployeeId,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayFile = can(auth, 'inventory.procurement');
    const mayApprove =
        can(auth, 'inventory.approval') && procurement.status === 'submitted';
    const mayReceive =
        can(auth, 'inventory.receipt') && procurement.status === 'approved';
    const editable = mayFile && isProcurementEditable(procurement);

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [decision, setDecision] = useState<ApprovalDecision | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);

    const creator = personOf(procurement.created_by);
    const lines = procurement.inventory_procurement_items ?? [];
    const receipts = procurement.inventory_receipts ?? [];
    const totalQuantity = lines.reduce((sum, line) => sum + line.quantity, 0);

    function decide(chosen: ApprovalDecision): void {
        setDecision(chosen);
        setDecisionKey((key) => key + 1);
    }

    function destroyProcurement(): void {
        router.delete(
            InventoryProcurementController.destroy.url(procurement.id),
            {
                onStart: () => setIsDeleting(true),
                onFinish: () => {
                    setIsDeleting(false);
                    setDeleteOpen(false);
                },
            },
        );
    }

    return (
        <>
            <Head
                title={__('Procurement :number', {
                    number: procurement.request_number,
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={procurementsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Procurements')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <ShoppingCart className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {procurement.title}
                            </h1>
                            <WorkflowStatusBadge status={procurement.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <Hash className="size-3.5" />
                                <span className="font-mono">
                                    {procurement.request_number}
                                </span>
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <UserRound className="size-3.5" />
                                {creator?.name ?? '—'}
                            </span>
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarDays className="size-3.5" />
                                {formatAttendanceDate(procurement.created_at)}
                            </span>
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {mayApprove && (
                            <>
                                <Button
                                    variant="outline"
                                    onClick={() => decide('reject')}
                                    className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                                >
                                    <CircleX className="size-4" />
                                    {__('Reject')}
                                </Button>
                                <Button
                                    onClick={() => decide('approve')}
                                    className="cursor-pointer gap-2"
                                >
                                    <CircleCheck className="size-4" />
                                    {__('Approve')}
                                </Button>
                            </>
                        )}
                        {mayReceive && (
                            <Button asChild className="gap-2">
                                <Link
                                    href={receiptCreate({
                                        query: {
                                            procurement_id: procurement.id,
                                        },
                                    })}
                                >
                                    <ClipboardCheck className="size-4" />
                                    {__('Receive Items')}
                                </Link>
                            </Button>
                        )}
                        {editable && (
                            <>
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setFormKey((key) => key + 1);
                                        setFormOpen(true);
                                    }}
                                    className="cursor-pointer gap-2"
                                >
                                    <Pencil className="size-4" />
                                    {__('Edit')}
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setDeleteOpen(true)}
                                    className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                                >
                                    <Trash2 className="size-4" />
                                    {__('Delete')}
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Summary')}
                            icon={<ShoppingCart className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3">
                                <Metric
                                    label={__('Item Lines')}
                                    value={lines.length}
                                />
                                <Metric
                                    label={__('Total Quantity')}
                                    value={formatQuantity(totalQuantity)}
                                />
                                <Metric
                                    label={__('Receipts')}
                                    value={receipts.length}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Items')}
                            icon={<Package className="size-4" />}
                            flush
                        >
                            {lines.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__('No items on this procurement.')}
                                </p>
                            ) : (
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            <th className="w-12 px-6 py-3">
                                                #
                                            </th>
                                            <th className="px-6 py-3">
                                                {__('Item')}
                                            </th>
                                            <th className="px-6 py-3 text-right">
                                                {__('Quantity')}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {lines.map((line, index) => (
                                            <tr key={line.id}>
                                                <td className="px-6 py-3 font-mono text-xs text-muted-foreground">
                                                    {index + 1}
                                                </td>
                                                <td className="px-6 py-3">
                                                    <p className="font-medium text-foreground">
                                                        {line.item?.name ??
                                                            line.item_name ??
                                                            __('Unknown')}
                                                    </p>
                                                    {line.item?.code && (
                                                        <p className="font-mono text-xs text-muted-foreground">
                                                            {line.item.code}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 text-right whitespace-nowrap text-foreground tabular-nums">
                                                    {formatQuantity(
                                                        line.quantity,
                                                    )}{' '}
                                                    <span className="text-muted-foreground">
                                                        {line.item?.unit}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Receipts (:count)', {
                                count: receipts.length,
                            })}
                            icon={<ClipboardCheck className="size-4" />}
                            flush
                        >
                            {receipts.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {procurement.status === 'approved'
                                        ? __(
                                              'Nothing has been received for this procurement yet.',
                                          )
                                        : __(
                                              'Items can be received once the procurement is approved.',
                                          )}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {receipts.map((receipt) => (
                                        <li
                                            key={receipt.id}
                                            className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm"
                                        >
                                            <div className="min-w-0">
                                                <p className="font-mono font-medium text-foreground">
                                                    {receipt.receipt_number}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {[
                                                        receipt.warehouse?.name,
                                                        personOf(
                                                            receipt.received_by,
                                                        )?.name,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </p>
                                            </div>
                                            <span className="text-muted-foreground tabular-nums">
                                                {formatAttendanceDate(
                                                    receipt.receipt_date,
                                                )}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Details')}
                            icon={<Hash className="size-4" />}
                        >
                            <dl className="space-y-4 text-sm">
                                <div className="space-y-1">
                                    <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {__('Request Number')}
                                    </dt>
                                    <dd className="font-mono text-foreground">
                                        {procurement.request_number}
                                    </dd>
                                </div>
                                <div className="space-y-1">
                                    <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {__('Prepared By')}
                                    </dt>
                                    <dd className="text-foreground">
                                        {creator?.name ?? '—'}
                                        {creator?.emp_number && (
                                            <span className="block font-mono text-xs text-muted-foreground">
                                                {creator.emp_number}
                                            </span>
                                        )}
                                    </dd>
                                </div>
                                <div className="space-y-1">
                                    <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {__('Created')}
                                    </dt>
                                    <dd className="text-foreground tabular-nums">
                                        {formatDateTime(procurement.created_at)}
                                    </dd>
                                </div>
                                <div className="space-y-1">
                                    <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {__('Approved At')}
                                    </dt>
                                    <dd className="text-foreground tabular-nums">
                                        {formatDateTime(
                                            procurement.approved_at,
                                        )}
                                    </dd>
                                </div>
                            </dl>
                        </SectionCard>

                        <SectionCard
                            title={__('Approval History')}
                            icon={<History className="size-4" />}
                            flush
                        >
                            <DecisionHistory
                                decisions={(
                                    procurement.inventory_procurement_approvals ??
                                    []
                                ).map((approval) => ({
                                    id: approval.id,
                                    status: approval.status,
                                    notes: approval.notes,
                                    at: approval.approved_at,
                                    approver: approval.approver ?? null,
                                }))}
                                emptyText={
                                    procurement.status === 'draft'
                                        ? __(
                                              'This is still a draft and has not been submitted.',
                                          )
                                        : __('No decision has been made yet.')
                                }
                            />
                        </SectionCard>
                    </div>
                </div>
            </div>

            <ProcurementFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                procurement={procurement}
                itemOptions={itemOptions}
                employeeOptions={employeeOptions}
                actingEmployeeId={actingEmployeeId}
            />

            <ApprovalDecisionDialog
                key={decisionKey}
                decision={decision}
                onOpenChange={(open) => !open && setDecision(null)}
                url={
                    decision === 'reject'
                        ? InventoryProcurementController.reject.url(
                              procurement.id,
                          )
                        : InventoryProcurementController.approve.url(
                              procurement.id,
                          )
                }
                description={__('Procurement :number — :title', {
                    number: procurement.request_number,
                    title: procurement.title,
                })}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Procurement')}
                description={__(
                    'Delete the procurement ":title" and its item lines? This cannot be undone.',
                    { title: procurement.title },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyProcurement}
            />
        </>
    );
}

ProcurementShow.layout = {
    breadcrumbs: [
        { title: __('Inventory'), href: '#' },
        { title: __('Procurements'), href: procurementsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

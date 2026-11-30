import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Ban,
    CalendarDays,
    CircleCheck,
    CircleX,
    ClipboardCheck,
    FileText,
    History,
    Info,
    ListChecks,
    PackageCheck,
    Pencil,
    ShoppingBag,
    Trash2,
    User,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentProcurementController from '@/actions/App/Http/Controllers/EquipmentProcurementController';
import type { ApprovalDecision } from '@/components/approval-decision-dialog';
import { ApprovalDecisionDialog } from '@/components/approval-decision-dialog';
import { Metric, SectionCard } from '@/components/management-ui';
import { RequestStatusBadge } from '@/components/request-status-badge';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { DecisionHistory } from '@/pages/inventory/procurements/components/decision-history';
import { formatRupiah } from '@/pages/research/components/academic-utils';
import { index as procurementsIndex } from '@/routes/equipment-procurements';
import {
    create as receiptCreate,
    show as receiptShow,
} from '@/routes/equipment-receipts';
import type {
    EquipmentProcurementRecord,
    ProcurementModelOption,
} from '@/types';
import { CancelProcurementDialog } from './components/cancel-procurement-dialog';
import { ProcurementFormModal } from './components/procurement-form-modal';
import {
    formatDateTime,
    formatQuantity,
    isDeletable,
    isEditable,
    lineTotal,
} from './components/procurement-utils';

type PageProps = {
    procurement: EquipmentProcurementRecord;
    modelOptions: ProcurementModelOption[];
    canManage: boolean;
};

export default function EquipmentProcurementShow({
    procurement,
    modelOptions,
    canManage,
}: PageProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [decision, setDecision] = useState<ApprovalDecision | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [isCancelling, setIsCancelling] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const lines = procurement.equipment_procurement_items ?? [];
    const receipts = procurement.equipment_receipts ?? [];
    const decisions = (
        procurement.equipment_procurement_approvals ?? []
    ).filter((approval) => approval.status !== 'pending');
    const totalUnits = lines.reduce((sum, line) => sum + line.quantity, 0);
    const estimatedTotal = lines.reduce(
        (sum, line) => sum + lineTotal(line),
        0,
    );

    const editable = canManage && isEditable(procurement);
    const mayDecide = canManage && procurement.status === 'pending';
    const mayReceive = canManage && procurement.status === 'approved';
    const mayDelete =
        canManage && isDeletable(procurement) && receipts.length === 0;

    function decide(next: ApprovalDecision): void {
        setDecisionKey((key) => key + 1);
        setDecision(next);
    }

    function cancelProcurement(): void {
        router.post(
            EquipmentProcurementController.cancel.url(procurement.id),
            {},
            {
                preserveScroll: true,
                onStart: () => setIsCancelling(true),
                onFinish: () => {
                    setIsCancelling(false);
                    setCancelOpen(false);
                },
            },
        );
    }

    function destroyProcurement(): void {
        router.delete(
            EquipmentProcurementController.destroy.url(procurement.id),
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
                title={__('Procurement Details - :number', {
                    number: procurement.procurement_number,
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={procurementsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Equipment Procurements')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <ShoppingBag className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {procurement.title}
                            </h1>
                            <RequestStatusBadge status={procurement.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="font-mono">
                                {procurement.procurement_number}
                            </span>
                            {procurement.requester && (
                                <span className="inline-flex items-center gap-1.5">
                                    <User className="size-3.5" />
                                    {procurement.requester.name}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarDays className="size-3.5" />
                                {formatAttendanceDate(procurement.request_date)}
                            </span>
                        </div>
                    </div>
                    {canManage && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {mayDecide && (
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
                                                equipment_procurement_id:
                                                    procurement.id,
                                            },
                                        })}
                                    >
                                        <PackageCheck className="size-4" />
                                        {__('Record Receipt')}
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
                                        onClick={() => setCancelOpen(true)}
                                        className="cursor-pointer gap-2"
                                    >
                                        <Ban className="size-4" />
                                        {__('Cancel Procurement')}
                                    </Button>
                                </>
                            )}
                            {mayDelete && (
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => setDeleteOpen(true)}
                                    aria-label={__('Delete')}
                                    className="cursor-pointer text-destructive hover:text-destructive"
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            )}
                        </div>
                    )}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Summary')}
                            icon={<Info className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3">
                                <Metric
                                    label={__('Item Lines')}
                                    value={formatQuantity(lines.length)}
                                />
                                <Metric
                                    label={__('Total Units')}
                                    value={formatQuantity(totalUnits)}
                                />
                                <Metric
                                    label={__('Estimated total')}
                                    value={
                                        estimatedTotal > 0
                                            ? formatRupiah(estimatedTotal)
                                            : '—'
                                    }
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Description / Justification')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {procurement.description ||
                                    __('No description provided.')}
                            </p>
                        </SectionCard>

                        <SectionCard
                            title={__('Items (:count)', {
                                count: lines.length,
                            })}
                            icon={<ListChecks className="size-4" />}
                            flush
                        >
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                                    <thead>
                                        <tr className="border-b text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            <th className="px-6 py-3">
                                                {__('Item / Model')}
                                            </th>
                                            <th className="px-6 py-3 text-right">
                                                {__('Qty')}
                                            </th>
                                            <th className="px-6 py-3 text-right">
                                                {__('Est. Unit Price')}
                                            </th>
                                            <th className="px-6 py-3 text-right">
                                                {__('Total')}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {lines.map((line) => (
                                            <tr key={line.id}>
                                                <td className="px-6 py-3">
                                                    <p className="font-medium text-foreground">
                                                        {line.name}
                                                    </p>
                                                    {line.specification && (
                                                        <p className="text-xs whitespace-pre-line text-muted-foreground">
                                                            {line.specification}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 text-right tabular-nums">
                                                    {formatQuantity(
                                                        line.quantity,
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 text-right whitespace-nowrap tabular-nums">
                                                    {formatRupiah(
                                                        line.estimated_unit_price,
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                                                    {line.estimated_unit_price ===
                                                    null
                                                        ? '—'
                                                        : formatRupiah(
                                                              lineTotal(line),
                                                          )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    {estimatedTotal > 0 && (
                                        <tfoot>
                                            <tr className="border-t bg-muted/30 font-semibold">
                                                <td
                                                    colSpan={3}
                                                    className="px-6 py-3 text-right"
                                                >
                                                    {__('Estimated total')}
                                                </td>
                                                <td className="px-6 py-3 text-right whitespace-nowrap tabular-nums">
                                                    {formatRupiah(
                                                        estimatedTotal,
                                                    )}
                                                </td>
                                            </tr>
                                        </tfoot>
                                    )}
                                </table>
                            </div>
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
                                              'Receipts can be recorded once the procurement is approved.',
                                          )}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {receipts.map((receipt) => (
                                        <li key={receipt.id}>
                                            <Link
                                                href={receiptShow(receipt.id)}
                                                className="flex items-center justify-between gap-4 px-6 py-3 text-sm transition-colors hover:bg-muted/40"
                                            >
                                                <div className="min-w-0">
                                                    <p className="font-mono font-medium text-foreground">
                                                        {receipt.receipt_number}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {receipt.supplier_name ||
                                                            __(
                                                                'No supplier recorded',
                                                            )}
                                                    </p>
                                                </div>
                                                <div className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                                                    <p>
                                                        {formatAttendanceDate(
                                                            receipt.receipt_date,
                                                        )}
                                                    </p>
                                                    <p>
                                                        {__(':count items', {
                                                            count:
                                                                receipt.equipment_receipt_items_count ??
                                                                0,
                                                        })}
                                                    </p>
                                                </div>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Details')}
                            icon={<Info className="size-4" />}
                        >
                            <dl className="space-y-3 text-sm">
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">
                                        {__('Requested By')}
                                    </dt>
                                    <dd className="text-right text-foreground">
                                        {procurement.requester?.name ?? '—'}
                                        {procurement.requester?.emp_number && (
                                            <span className="block font-mono text-xs text-muted-foreground">
                                                {
                                                    procurement.requester
                                                        .emp_number
                                                }
                                            </span>
                                        )}
                                    </dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">
                                        {__('Request Date')}
                                    </dt>
                                    <dd className="text-foreground tabular-nums">
                                        {formatAttendanceDate(
                                            procurement.request_date,
                                        )}
                                    </dd>
                                </div>
                                {procurement.approver && (
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">
                                            {__('Approved By')}
                                        </dt>
                                        <dd className="text-right text-foreground">
                                            {procurement.approver.name}
                                        </dd>
                                    </div>
                                )}
                                {procurement.approved_at && (
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">
                                            {__('Approved At')}
                                        </dt>
                                        <dd className="text-foreground tabular-nums">
                                            {formatDateTime(
                                                procurement.approved_at,
                                            )}
                                        </dd>
                                    </div>
                                )}
                            </dl>
                        </SectionCard>

                        <SectionCard
                            title={__('Approval History')}
                            icon={<History className="size-4" />}
                            flush
                        >
                            <DecisionHistory
                                decisions={decisions.map((approval) => ({
                                    id: approval.id,
                                    status:
                                        approval.status === 'approved'
                                            ? 'approved'
                                            : 'rejected',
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

            {editable && (
                <ProcurementFormModal
                    key={formKey}
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    procurement={procurement}
                    modelOptions={modelOptions}
                />
            )}

            <ApprovalDecisionDialog
                key={`decision-${decisionKey}`}
                decision={decision}
                onOpenChange={(open) => !open && setDecision(null)}
                url={
                    decision === 'reject'
                        ? EquipmentProcurementController.reject.url(
                              procurement.id,
                          )
                        : EquipmentProcurementController.approve.url(
                              procurement.id,
                          )
                }
                description={
                    decision === 'reject'
                        ? __(
                              'Reject procurement :number? The requester will see your reason.',
                              { number: procurement.procurement_number },
                          )
                        : __(
                              'Approve procurement :number so its equipment can be bought and received.',
                              { number: procurement.procurement_number },
                          )
                }
            />

            <CancelProcurementDialog
                open={cancelOpen}
                number={procurement.procurement_number}
                processing={isCancelling}
                onClose={() => setCancelOpen(false)}
                onConfirm={cancelProcurement}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Procurement')}
                description={__(
                    'Delete procurement :number and its item lines? This cannot be undone.',
                    { number: procurement.procurement_number },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyProcurement}
            />
        </>
    );
}

EquipmentProcurementShow.layout = {
    breadcrumbs: [
        { title: __('Equipment Procurements'), href: procurementsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

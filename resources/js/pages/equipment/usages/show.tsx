import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlarmClock,
    ArrowLeft,
    CalendarRange,
    CircleCheck,
    CircleX,
    FileText,
    HandHelping,
    Hash,
    History,
    Mail,
    Monitor,
    Pencil,
    Trash2,
    Undo2,
    User,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentUsageApprovalController from '@/actions/App/Http/Controllers/EquipmentUsageApprovalController';
import EquipmentUsageController from '@/actions/App/Http/Controllers/EquipmentUsageController';
import type { ApprovalDecision } from '@/components/approval-decision-dialog';
import { ApprovalDecisionDialog } from '@/components/approval-decision-dialog';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { DecisionHistory } from '@/pages/inventory/procurements/components/decision-history';
import { show as equipmentShow } from '@/routes/equipment';
import { index as equipmentUsagesIndex } from '@/routes/equipment-usages';
import type { Auth, EquipmentLoan, EquipmentOption } from '@/types';
import {
    ConfirmActionDialog,
    equipmentTitle,
    formatPlannedDateTime,
    formatRecordedDateTime,
    LoanStatusBadge,
} from './components/equipment-flow-utils';
import { LoanFormModal } from './components/loan-form-modal';

type PageProps = {
    auth: Auth;
    usage: EquipmentLoan;
    equipment: EquipmentOption[];
};

export default function EquipmentUsageShow({ usage, equipment }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayOpenEquipment =
        can(auth, 'equipment.view') || can(auth, 'equipment.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [decision, setDecision] = useState<ApprovalDecision | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);
    const [returnOpen, setReturnOpen] = useState(false);
    const [isReturning, setIsReturning] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const item = usage.equipment;
    const title = equipmentTitle(item);
    const hasActions =
        usage.can.decide ||
        usage.can.return ||
        usage.can.edit ||
        usage.can.delete;

    function openDecision(next: ApprovalDecision): void {
        setDecisionKey((key) => key + 1);
        setDecision(next);
    }

    function confirmReturn(): void {
        router.post(
            EquipmentUsageController.return.url(usage.id),
            {},
            {
                preserveScroll: true,
                onStart: () => setIsReturning(true),
                onFinish: () => {
                    setIsReturning(false);
                    setReturnOpen(false);
                },
            },
        );
    }

    function destroyLoan(): void {
        router.delete(EquipmentUsageController.destroy.url(usage.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <>
            <Head title={__('Loan Detail: :title', { title })} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={equipmentUsagesIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Equipment Loans')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <HandHelping className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {title}
                            </h1>
                            <LoanStatusBadge
                                status={usage.status}
                                overdue={usage.is_overdue}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            {item && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Hash className="size-3.5" />
                                    <span className="font-mono">
                                        {item.equipment_number}
                                    </span>
                                </span>
                            )}
                            {usage.borrower && (
                                <span className="inline-flex items-center gap-1.5">
                                    <User className="size-3.5" />
                                    {usage.borrower.name}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarRange className="size-3.5" />
                                {formatPlannedDateTime(
                                    usage.planned_start_date,
                                )}
                            </span>
                        </div>
                    </div>
                    {hasActions && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {usage.can.decide && (
                                <>
                                    <Button
                                        variant="outline"
                                        onClick={() => openDecision('reject')}
                                        className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                                    >
                                        <CircleX className="size-4" />
                                        {__('Reject')}
                                    </Button>
                                    <Button
                                        onClick={() => openDecision('approve')}
                                        className="cursor-pointer gap-2"
                                    >
                                        <CircleCheck className="size-4" />
                                        {__('Approve')}
                                    </Button>
                                </>
                            )}
                            {usage.can.return && (
                                <Button
                                    onClick={() => setReturnOpen(true)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Undo2 className="size-4" />
                                    {__('Record Return')}
                                </Button>
                            )}
                            {usage.can.edit && (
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
                            )}
                            {usage.can.delete && (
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

                {usage.is_overdue && (
                    <div className="flex gap-3 rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-300">
                        <AlarmClock className="mt-0.5 size-4 shrink-0" />
                        <p>
                            {__(
                                'This equipment was due back on :date and has not been returned.',
                                {
                                    date: formatPlannedDateTime(
                                        usage.planned_return_date,
                                    ),
                                },
                            )}
                        </p>
                    </div>
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Loan Period')}
                            icon={<CalendarRange className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 [&_p:last-child]:text-base">
                                <Metric
                                    label={__('Planned Start')}
                                    value={formatPlannedDateTime(
                                        usage.planned_start_date,
                                    )}
                                />
                                <Metric
                                    label={__('Planned Return')}
                                    value={formatPlannedDateTime(
                                        usage.planned_return_date,
                                    )}
                                />
                                <Metric
                                    label={__('Handed Over')}
                                    value={formatRecordedDateTime(
                                        usage.actual_start_date,
                                    )}
                                />
                                <Metric
                                    label={__('Returned')}
                                    value={formatRecordedDateTime(
                                        usage.actual_return_date,
                                    )}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Purpose')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {usage.purpose || (
                                    <span className="text-muted-foreground">
                                        {__('No purpose given.')}
                                    </span>
                                )}
                            </p>
                        </SectionCard>

                        <SectionCard
                            title={__('Approval History')}
                            icon={<History className="size-4" />}
                            flush
                        >
                            <DecisionHistory
                                decisions={(
                                    usage.equipment_usage_approvals ?? []
                                )
                                    .filter(
                                        (approval) =>
                                            approval.status !== 'pending',
                                    )
                                    .map((approval) => ({
                                        id: approval.id,
                                        status: approval.status as
                                            | 'approved'
                                            | 'rejected',
                                        notes: approval.notes,
                                        at: approval.approved_at,
                                        approver: approval.approver ?? null,
                                    }))}
                                emptyText={
                                    usage.status === 'requested'
                                        ? __(
                                              'Waiting for an equipment manager to decide.',
                                          )
                                        : __('No decision was recorded.')
                                }
                            />
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Equipment')}
                            icon={<Monitor className="size-4" />}
                        >
                            {item ? (
                                <dl className="space-y-3 text-sm">
                                    <div>
                                        {mayOpenEquipment ? (
                                            <Link
                                                href={equipmentShow(item.id)}
                                                className="font-medium text-foreground hover:underline"
                                            >
                                                {title}
                                            </Link>
                                        ) : (
                                            <p className="font-medium text-foreground">
                                                {title}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center justify-between gap-3">
                                        <dt className="text-muted-foreground">
                                            {__('Equipment Number')}
                                        </dt>
                                        <dd className="font-mono text-foreground">
                                            {item.equipment_number}
                                        </dd>
                                    </div>
                                    {item.serial_number && (
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="text-muted-foreground">
                                                {__('Serial Number')}
                                            </dt>
                                            <dd className="font-mono text-foreground">
                                                {item.serial_number}
                                            </dd>
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between gap-3">
                                        <dt className="text-muted-foreground">
                                            {__('Condition')}
                                        </dt>
                                        <dd className="text-foreground capitalize">
                                            {__(item.condition)}
                                        </dd>
                                    </div>
                                </dl>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    —
                                </p>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Borrower')}
                            icon={<User className="size-4" />}
                        >
                            {usage.borrower ? (
                                <div className="space-y-2 text-sm">
                                    <p className="font-medium text-foreground">
                                        {usage.borrower.name}
                                    </p>
                                    {usage.borrower.email && (
                                        <p className="flex items-center gap-2 text-muted-foreground">
                                            <Mail className="size-4" />
                                            {usage.borrower.email}
                                        </p>
                                    )}
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {__('Requested on :date', {
                                            date: formatRecordedDateTime(
                                                usage.created_at,
                                            ),
                                        })}
                                    </p>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    —
                                </p>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <LoanFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                loan={usage}
                equipment={equipment}
            />

            <ApprovalDecisionDialog
                key={decisionKey}
                decision={decision}
                onOpenChange={(open) => !open && setDecision(null)}
                url={
                    decision
                        ? EquipmentUsageApprovalController[decision].url(
                              usage.id,
                          )
                        : ''
                }
                description={
                    decision === 'reject'
                        ? __(
                              'Reject the loan of :equipment to :name. Tell them why.',
                              {
                                  equipment: title,
                                  name: usage.borrower?.name ?? '',
                              },
                          )
                        : __(
                              'Approve the loan of :equipment to :name. The equipment is marked as in use.',
                              {
                                  equipment: title,
                                  name: usage.borrower?.name ?? '',
                              },
                          )
                }
            />

            <ConfirmActionDialog
                open={returnOpen}
                title={__('Record Return')}
                description={__(
                    'Confirm that :equipment has been returned. It becomes available again.',
                    { equipment: title },
                )}
                confirmLabel={__('Record Return')}
                icon={<Undo2 className="size-4" />}
                processing={isReturning}
                onCancel={() => setReturnOpen(false)}
                onConfirm={confirmReturn}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Loan Request')}
                description={__(
                    'Delete the loan request for :equipment? This cannot be undone.',
                    { equipment: title },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyLoan}
            />
        </>
    );
}

EquipmentUsageShow.layout = {
    breadcrumbs: [
        { title: __('Equipment Loans'), href: equipmentUsagesIndex() },
        { title: __('Detail'), href: '' },
    ],
};

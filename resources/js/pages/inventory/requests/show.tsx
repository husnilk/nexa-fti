import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    CircleCheck,
    CircleX,
    ClipboardList,
    Hash,
    History,
    Package,
    PackageOpen,
    Pencil,
    Trash2,
    UserRound,
} from 'lucide-react';
import { useState } from 'react';
import InventoryRequestController from '@/actions/App/Http/Controllers/Inventory/InventoryRequestController';
import type { ApprovalDecision } from '@/components/approval-decision-dialog';
import { ApprovalDecisionDialog } from '@/components/approval-decision-dialog';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { DecisionHistory } from '@/pages/inventory/procurements/components/decision-history';
import {
    formatDateTime,
    formatQuantity,
    personOf,
    WorkflowStatusBadge,
} from '@/pages/inventory/procurements/components/workflow-utils';
import { create as issueCreate } from '@/routes/inventory-issues';
import { index as requestsIndex } from '@/routes/inventory-requests';
import type {
    Auth,
    InventoryItemOption,
    InventoryPerson,
    InventoryRequest,
} from '@/types';
import { RequestFormModal } from './components/request-form-modal';

type PageProps = {
    auth: Auth;
    inventoryRequest: InventoryRequest;
    /** Whether the user is the requester or an approver. */
    mayChange: boolean;
    itemOptions: InventoryItemOption[];
    employeeOptions: InventoryPerson[];
    actingEmployeeId: string | null;
};

export default function RequestShow({
    inventoryRequest,
    mayChange,
    itemOptions,
    employeeOptions,
    actingEmployeeId,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const isPending = inventoryRequest.status === 'pending';
    const mayApprove = can(auth, 'inventory.approval') && isPending;
    const mayIssue =
        can(auth, 'inventory.issue') && inventoryRequest.status === 'approved';
    const editable = mayChange && isPending;

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [decision, setDecision] = useState<ApprovalDecision | null>(null);
    const [decisionKey, setDecisionKey] = useState(0);

    const requester = inventoryRequest.employee ?? null;
    const approver = personOf(inventoryRequest.approved_by);
    const lines = inventoryRequest.inventory_request_items ?? [];
    const issues = inventoryRequest.inventory_issues ?? [];
    const totalQuantity = lines.reduce((sum, line) => sum + line.quantity, 0);

    function decide(chosen: ApprovalDecision): void {
        setDecision(chosen);
        setDecisionKey((key) => key + 1);
    }

    function destroyRequest(): void {
        router.delete(
            InventoryRequestController.destroy.url(inventoryRequest.id),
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
                title={__('Request :number', {
                    number: inventoryRequest.request_number,
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={requestsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Inventory Requests')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <ClipboardList className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="font-mono text-2xl font-semibold tracking-tight">
                                {inventoryRequest.request_number}
                            </h1>
                            <WorkflowStatusBadge
                                status={inventoryRequest.status}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <UserRound className="size-3.5" />
                                {requester?.name ?? __('Unknown requester')}
                            </span>
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarDays className="size-3.5" />
                                {formatAttendanceDate(
                                    inventoryRequest.request_date,
                                )}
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
                        {mayIssue && (
                            <Button asChild className="gap-2">
                                <Link
                                    href={issueCreate({
                                        query: {
                                            request_id: inventoryRequest.id,
                                        },
                                    })}
                                >
                                    <PackageOpen className="size-4" />
                                    {__('Issue Items')}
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
                            icon={<ClipboardList className="size-4" />}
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
                                    label={__('Issues')}
                                    value={issues.length}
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
                                    {__('No items on this request.')}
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
                                                <td className="px-6 py-3 align-top font-mono text-xs text-muted-foreground">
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
                                                    {line.specification && (
                                                        <p className="mt-1 text-xs text-muted-foreground">
                                                            {line.specification}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 text-right align-top whitespace-nowrap text-foreground tabular-nums">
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
                            title={__('Issues (:count)', {
                                count: issues.length,
                            })}
                            icon={<PackageOpen className="size-4" />}
                            flush
                        >
                            {issues.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {inventoryRequest.status === 'approved'
                                        ? __(
                                              'Nothing has been issued for this request yet.',
                                          )
                                        : __(
                                              'Items can be issued once the request is approved.',
                                          )}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {issues.map((issue) => (
                                        <li
                                            key={issue.id}
                                            className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm"
                                        >
                                            <div className="min-w-0">
                                                <p className="font-mono font-medium text-foreground">
                                                    {issue.issue_number}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {[
                                                        issue.warehouse?.name,
                                                        personOf(
                                                            issue.issued_by,
                                                        )?.name,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </p>
                                            </div>
                                            <span className="text-muted-foreground tabular-nums">
                                                {formatAttendanceDate(
                                                    issue.issue_date,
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
                                        {__('Requested By')}
                                    </dt>
                                    <dd className="text-foreground">
                                        {requester?.name ?? '—'}
                                        {requester?.emp_number && (
                                            <span className="block font-mono text-xs text-muted-foreground">
                                                {requester.emp_number}
                                            </span>
                                        )}
                                    </dd>
                                </div>
                                <div className="space-y-1">
                                    <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {__('Request Date')}
                                    </dt>
                                    <dd className="text-foreground tabular-nums">
                                        {formatAttendanceDate(
                                            inventoryRequest.request_date,
                                        )}
                                    </dd>
                                </div>
                                <div className="space-y-1">
                                    <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {__('Approved By')}
                                    </dt>
                                    <dd className="text-foreground">
                                        {approver?.name ?? '—'}
                                    </dd>
                                </div>
                                <div className="space-y-1">
                                    <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {__('Approved At')}
                                    </dt>
                                    <dd className="text-foreground tabular-nums">
                                        {formatDateTime(
                                            inventoryRequest.approved_at,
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
                                    inventoryRequest.inventory_request_approvals ??
                                    []
                                ).map((approval) => ({
                                    id: approval.id,
                                    status: approval.status,
                                    notes: approval.notes,
                                    at: approval.action_date,
                                    approver: approval.approver ?? null,
                                }))}
                                emptyText={__('No decision has been made yet.')}
                            />
                        </SectionCard>
                    </div>
                </div>
            </div>

            <RequestFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                inventoryRequest={inventoryRequest}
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
                        ? InventoryRequestController.reject.url(
                              inventoryRequest.id,
                          )
                        : InventoryRequestController.approve.url(
                              inventoryRequest.id,
                          )
                }
                description={__('Request :number from :name', {
                    number: inventoryRequest.request_number,
                    name: requester?.name ?? '',
                })}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Request')}
                description={__(
                    'Delete request :number and its item lines? This cannot be undone.',
                    { number: inventoryRequest.request_number },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyRequest}
            />
        </>
    );
}

RequestShow.layout = {
    breadcrumbs: [
        { title: __('Inventory'), href: '#' },
        { title: __('Inventory Requests'), href: requestsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

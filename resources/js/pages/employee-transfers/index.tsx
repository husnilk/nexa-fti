import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Ban,
    ArrowRight,
    Check,
    CheckCircle2,
    Clock,
    Inbox,
    Plus,
    Send,
    X,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import EmployeeTransferController from '@/actions/App/Http/Controllers/Hr/EmployeeTransferController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    SegmentedControl,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { RejectTransferDialog } from '@/pages/employee-transfers/components/reject-transfer-dialog';
import { TransferRequestModal } from '@/pages/employee-transfers/components/transfer-request-modal';
import { index as employeeTransfersIndex } from '@/routes/employee-transfers';
import { index as employeesIndex } from '@/routes/employees';
import type {
    EmployeeTransfer,
    TransferableEmployee,
    TransferOrganization,
    TransferStatus,
} from '@/types/employee-transfer';

type PageProps = {
    transfers: EmployeeTransfer[];
    destination: TransferOrganization | null;
    employees: TransferableEmployee[];
    can: { create: boolean };
};

type View = 'active' | 'incoming' | 'outgoing';

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
});

function TransferStatusBadge({ status }: { status: TransferStatus }) {
    const styles: Record<TransferStatus, string> = {
        pending: 'border-border bg-muted text-foreground',
        approved: 'border-primary/20 bg-primary/10 text-primary',
        rejected: 'border-destructive/20 bg-destructive/10 text-destructive',
        cancelled: 'border-border bg-background text-muted-foreground',
    };
    const labels: Record<TransferStatus, string> = {
        pending: __('Pending'),
        approved: __('Approved'),
        rejected: __('Rejected'),
        cancelled: __('Cancelled'),
    };
    const icons: Record<TransferStatus, typeof Clock> = {
        pending: Clock,
        approved: CheckCircle2,
        rejected: XCircle,
        cancelled: Ban,
    };
    const Icon = icons[status];

    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium',
                styles[status],
            )}
        >
            <Icon className="size-3" />
            {labels[status]}
        </span>
    );
}

export default function EmployeeTransferIndex({
    transfers,
    destination,
    employees,
    can,
}: PageProps) {
    const [view, setView] = useState<View>('active');
    const [search, setSearch] = useState('');
    const [formKey, setFormKey] = useState(0);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [approving, setApproving] = useState<EmployeeTransfer | null>(null);
    const [rejecting, setRejecting] = useState<EmployeeTransfer | null>(null);
    const [rejectKey, setRejectKey] = useState(0);
    const [isApproving, setIsApproving] = useState(false);
    const [cancelling, setCancelling] = useState<EmployeeTransfer | null>(null);
    const [isCancelling, setIsCancelling] = useState(false);

    const pending = transfers.filter((t) => t.status === 'pending');
    const awaitingDecision = pending.filter((t) => t.can.decide).length;
    const ourPending = pending.filter((t) => t.direction === 'outgoing').length;

    const viewTabs: { value: View; label: string; count: number }[] = [
        { value: 'active', label: __('Active'), count: pending.length },
        {
            value: 'incoming',
            label: __('Requests to Us'),
            count: transfers.filter((t) => t.direction === 'incoming').length,
        },
        {
            value: 'outgoing',
            label: __('Our Requests'),
            count: transfers.filter((t) => t.direction === 'outgoing').length,
        },
    ];

    const term = search.trim().toLowerCase();
    const visibleTransfers = transfers.filter((transfer) => {
        const matchesView =
            view === 'active'
                ? transfer.status === 'pending'
                : transfer.direction === view;
        const matchesSearch =
            term === '' ||
            [
                transfer.employee?.name,
                transfer.employee?.emp_number,
                transfer.original_organization?.name,
                transfer.destination_organization?.name,
                transfer.decree_number,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(term);

        return matchesView && matchesSearch;
    });

    function openForm(): void {
        setFormKey((key) => key + 1);
        setIsFormOpen(true);
    }

    function openReject(transfer: EmployeeTransfer): void {
        setRejectKey((key) => key + 1);
        setRejecting(transfer);
    }

    function cancelRequest(): void {
        if (!cancelling) {
            return;
        }

        router.post(
            EmployeeTransferController.cancel.url(cancelling.id),
            {},
            {
                preserveScroll: true,
                onStart: () => setIsCancelling(true),
                onFinish: () => setIsCancelling(false),
                onSuccess: () => setCancelling(null),
            },
        );
    }

    function approve(): void {
        if (!approving) {
            return;
        }

        router.post(
            EmployeeTransferController.approve.url(approving.id),
            {},
            {
                preserveScroll: true,
                onStart: () => setIsApproving(true),
                onFinish: () => setIsApproving(false),
                onSuccess: () => setApproving(null),
            },
        );
    }

    return (
        <>
            <Head title={__('Employee Transfer')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Employee Transfer')}
                    description={__(
                        'Request employees from other organizations and decide on requests for yours.',
                    )}
                    actions={
                        can.create && (
                            <Button
                                type="button"
                                onClick={openForm}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Request Transfer')}
                            </Button>
                        )
                    }
                >
                    <Link
                        href={employeesIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Employees')}
                    </Link>
                </PageHeader>

                {destination === null && (
                    <div className="rounded-md border border-dashed bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                        {__(
                            'Your account is not linked to an organization, so you cannot request transfers.',
                        )}
                    </div>
                )}

                <StatGroup columns={4}>
                    <Stat
                        label={__('Awaiting Your Decision')}
                        icon={<Inbox className="size-5" />}
                        value={awaitingDecision}
                    />
                    <Stat
                        label={__('Our Pending Requests')}
                        icon={<Send className="size-5" />}
                        value={ourPending}
                    />
                    <Stat
                        label={__('Approved')}
                        icon={<CheckCircle2 className="size-5" />}
                        value={
                            transfers.filter((t) => t.status === 'approved')
                                .length
                        }
                    />
                    <Stat
                        label={__('Rejected')}
                        icon={<XCircle className="size-5" />}
                        value={
                            transfers.filter((t) => t.status === 'rejected')
                                .length
                        }
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search employee, organization or decree...',
                                )}
                            />
                            <SegmentedControl
                                value={view}
                                onChange={setView}
                                options={viewTabs}
                            />
                        </>
                    }
                    footer={
                        visibleTransfers.length > 0 &&
                        __('Showing :count of :total transfers', {
                            count: visibleTransfers.length,
                            total: transfers.length,
                        })
                    }
                >
                    <table className="w-full min-w-[1000px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Employee')}</th>
                                <th className="px-6 py-3">{__('Transfer')}</th>
                                <th className="px-6 py-3">
                                    {__('Date / Decree')}
                                </th>
                                <th className="px-6 py-3">{__('Requested')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-48 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {visibleTransfers.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={<Inbox className="size-6" />}
                                            title={
                                                view === 'active'
                                                    ? __('No active transfers')
                                                    : __('No transfers found')
                                            }
                                            description={
                                                view === 'active'
                                                    ? __(
                                                          'Requests waiting for approval or rejection appear here.',
                                                      )
                                                    : undefined
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                visibleTransfers.map((transfer) => (
                                    <tr
                                        key={transfer.id}
                                        className="align-top transition-colors hover:bg-muted/50"
                                    >
                                        <td className="px-6 py-4">
                                            <p className="font-medium text-foreground">
                                                {transfer.employee?.name ?? '—'}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {transfer.employee?.emp_number}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <span className="text-muted-foreground">
                                                    {transfer
                                                        .original_organization
                                                        ?.name ?? '—'}
                                                </span>
                                                <ArrowRight className="size-3.5 shrink-0 text-primary" />
                                                <span className="font-medium text-foreground">
                                                    {transfer
                                                        .destination_organization
                                                        ?.name ?? '—'}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {transfer.direction ===
                                                'outgoing'
                                                    ? __('Our request')
                                                    : __('Request to us')}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="whitespace-nowrap text-foreground tabular-nums">
                                                {dateFormatter.format(
                                                    new Date(
                                                        transfer.transfer_date,
                                                    ),
                                                )}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {transfer.decree_number}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="text-foreground">
                                                {transfer.requester?.name ??
                                                    '—'}
                                            </p>
                                            <p className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                                                {dateFormatter.format(
                                                    new Date(
                                                        transfer.requested_at,
                                                    ),
                                                )}
                                            </p>
                                        </td>
                                        <td className="max-w-xs px-6 py-4">
                                            <TransferStatusBadge
                                                status={transfer.status}
                                            />
                                            {transfer.status === 'approved' &&
                                                transfer.approver && (
                                                    <p className="mt-1 text-xs text-muted-foreground">
                                                        {__('by :name', {
                                                            name: transfer
                                                                .approver.name,
                                                        })}
                                                    </p>
                                                )}
                                            {transfer.status === 'rejected' && (
                                                <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">
                                                    {transfer.rejected_reason}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            {transfer.can.cancel && (
                                                <div className="flex justify-end">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setCancelling(
                                                                transfer,
                                                            )
                                                        }
                                                        className="cursor-pointer gap-1.5"
                                                    >
                                                        <Ban className="size-3.5" />
                                                        {__('Cancel Request')}
                                                    </Button>
                                                </div>
                                            )}
                                            {transfer.can.decide && (
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            openReject(transfer)
                                                        }
                                                        className="cursor-pointer gap-1.5 text-destructive hover:text-destructive"
                                                    >
                                                        <X className="size-3.5" />
                                                        {__('Reject')}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() =>
                                                            setApproving(
                                                                transfer,
                                                            )
                                                        }
                                                        className="cursor-pointer gap-1.5"
                                                    >
                                                        <Check className="size-3.5" />
                                                        {__('Approve')}
                                                    </Button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            {can.create && destination && (
                <TransferRequestModal
                    key={formKey}
                    open={isFormOpen}
                    onOpenChange={setIsFormOpen}
                    employees={employees}
                    destination={destination}
                />
            )}

            <Dialog
                open={cancelling !== null}
                onOpenChange={(open) => !open && setCancelling(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {__('Cancel Transfer Request')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Withdraw the request to transfer :name to :to? :name stays in :from.',
                                {
                                    name: cancelling?.employee?.name ?? '',
                                    from:
                                        cancelling?.original_organization
                                            ?.name ?? '',
                                    to:
                                        cancelling?.destination_organization
                                            ?.name ?? '',
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setCancelling(null)}
                            className="cursor-pointer"
                        >
                            {__('Keep Request')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={cancelRequest}
                            disabled={isCancelling}
                            className="cursor-pointer gap-2"
                        >
                            <Ban className="size-4" />
                            {__('Cancel Request')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <RejectTransferDialog
                key={rejectKey}
                transfer={rejecting}
                onClose={() => setRejecting(null)}
            />

            <Dialog
                open={approving !== null}
                onOpenChange={(open) => !open && setApproving(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Approve Transfer')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                ':name will move from :from to :to. This changes the employee organization immediately.',
                                {
                                    name: approving?.employee?.name ?? '',
                                    from:
                                        approving?.original_organization
                                            ?.name ?? '',
                                    to:
                                        approving?.destination_organization
                                            ?.name ?? '',
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setApproving(null)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="button"
                            onClick={approve}
                            disabled={isApproving}
                            className="cursor-pointer gap-2"
                        >
                            <Check className="size-4" />
                            {__('Approve')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

EmployeeTransferIndex.layout = {
    breadcrumbs: [
        { title: __('Employees'), href: employeesIndex() },
        { title: __('Employee Transfer'), href: employeeTransfersIndex() },
    ],
};

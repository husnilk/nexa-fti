import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarClock,
    CircleX,
    Hammer,
    History,
    Image as ImageIcon,
    MessageSquareText,
    NotebookPen,
    Package,
    Pencil,
    ShieldCheck,
    Trash2,
    User,
    Wallet,
    Wrench,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentMaintenanceRequestController from '@/actions/App/Http/Controllers/EquipmentMaintenanceRequestController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { storageUrl } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { formatRupiah } from '@/pages/research/components/academic-utils';
import { show as equipmentShow } from '@/routes/equipment';
import { index as maintenanceIndex } from '@/routes/equipment-maintenance-requests';
import type { EquipmentMaintenance, MaintenanceEquipmentOption } from '@/types';
import { ActivityModal } from './components/activity-modal';
import {
    equipmentModelName,
    formatDateTime,
    MaintenancePriorityBadge,
    MaintenanceStatusBadge,
} from './components/maintenance-utils';
import { ReportIssueModal } from './components/report-issue-modal';
import type { MaintenanceResponse } from './components/respond-modal';
import { RespondModal } from './components/respond-modal';

type PageProps = {
    maintenanceRequest: EquipmentMaintenance;
    equipmentOptions: MaintenanceEquipmentOption[];
    can: {
        update: boolean;
        respond: boolean;
        addActivity: boolean;
        verify: boolean;
        delete: boolean;
        viewEquipment: boolean;
    };
};

/* Untranslated labels; pass them through `__()` when rendering. */
const conditionLabels: Record<string, string> = {
    excellent: 'Excellent',
    good: 'Good',
    fair: 'Fair',
    damaged: 'Damaged',
    broken: 'Broken',
};

export default function EquipmentMaintenanceShow({
    maintenanceRequest,
    equipmentOptions,
    can,
}: PageProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [response, setResponse] = useState<MaintenanceResponse | null>(null);
    const [respondKey, setRespondKey] = useState(0);
    const [activityOpen, setActivityOpen] = useState(false);
    const [activityKey, setActivityKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const equipment = maintenanceRequest.equipment;
    const modelName = equipmentModelName(equipment);
    const reporter = maintenanceRequest.reported_by_employee;
    const activities =
        maintenanceRequest.equipment_maintenance_activities ?? [];

    function openRespond(next: MaintenanceResponse): void {
        setRespondKey((key) => key + 1);
        setResponse(next);
    }

    function verify(): void {
        router.post(
            EquipmentMaintenanceRequestController.verify.url(
                maintenanceRequest.id,
            ),
            {},
            { preserveScroll: true },
        );
    }

    function destroyRequest(): void {
        router.delete(
            EquipmentMaintenanceRequestController.destroy.url(
                maintenanceRequest.id,
            ),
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
            <Head title={__('Maintenance Request Detail')} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={maintenanceIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Equipment Maintenance')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Wrench className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {modelName ??
                                    equipment?.equipment_number ??
                                    __('Maintenance Request')}
                            </h1>
                            <MaintenanceStatusBadge
                                status={maintenanceRequest.status}
                            />
                            <MaintenancePriorityBadge
                                priority={maintenanceRequest.priority}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            {equipment && (
                                <span className="inline-flex items-center gap-1.5 font-mono">
                                    <Package className="size-3.5" />
                                    {equipment.equipment_number}
                                </span>
                            )}
                            {reporter && (
                                <span className="inline-flex items-center gap-1.5">
                                    <User className="size-3.5" />
                                    {reporter.name}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarClock className="size-3.5" />
                                {__('Reported: :date', {
                                    date: formatDateTime(
                                        maintenanceRequest.created_at,
                                    ),
                                })}
                            </span>
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {can.respond && (
                            <>
                                <Button
                                    variant="outline"
                                    onClick={() => openRespond('rejected')}
                                    className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                                >
                                    <CircleX className="size-4" />
                                    {__('Reject Request')}
                                </Button>
                                <Button
                                    onClick={() => openRespond('in_progress')}
                                    className="cursor-pointer gap-2"
                                >
                                    <Hammer className="size-4" />
                                    {__('Start Maintenance')}
                                </Button>
                            </>
                        )}
                        {can.addActivity && (
                            <Button
                                onClick={() => {
                                    setActivityKey((key) => key + 1);
                                    setActivityOpen(true);
                                }}
                                className="cursor-pointer gap-2"
                            >
                                <NotebookPen className="size-4" />
                                {__('Update Progress')}
                            </Button>
                        )}
                        {can.verify && (
                            <Button
                                onClick={verify}
                                className="cursor-pointer gap-2"
                            >
                                <ShieldCheck className="size-4" />
                                {__('Verify & Close')}
                            </Button>
                        )}
                        {can.update && (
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
                        {can.delete && (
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
                </div>

                {can.verify && (
                    <div className="flex gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                        {__(
                            'The maintenance team marked this as resolved. Check the equipment and verify the fix to close the request.',
                        )}
                    </div>
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Issue Description')}
                            icon={<Wrench className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {maintenanceRequest.problem_description}
                            </p>
                            {maintenanceRequest.photo && (
                                <a
                                    href={storageUrl(maintenanceRequest.photo)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="group mt-6 block max-w-sm overflow-hidden rounded-md border"
                                >
                                    <img
                                        src={storageUrl(
                                            maintenanceRequest.photo,
                                        )}
                                        alt={__('Attachment')}
                                        className="aspect-video w-full object-cover transition-transform group-hover:scale-105"
                                    />
                                </a>
                            )}
                        </SectionCard>

                        {maintenanceRequest.notes && (
                            <SectionCard
                                title={
                                    maintenanceRequest.status === 'rejected'
                                        ? __('Rejection Reason')
                                        : __('Maintenance Notes')
                                }
                                icon={<MessageSquareText className="size-4" />}
                            >
                                <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                    {maintenanceRequest.notes}
                                </p>
                            </SectionCard>
                        )}

                        <SectionCard
                            title={__('Progress History')}
                            icon={<History className="size-4" />}
                            flush
                        >
                            {activities.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__('No progress logs yet.')}
                                </p>
                            ) : (
                                <ol className="divide-y">
                                    {activities.map((activity) => (
                                        <li
                                            key={activity.id}
                                            className="space-y-1.5 px-6 py-4"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="text-sm font-medium text-foreground">
                                                    {activity.performed_by ??
                                                        __('Unknown')}
                                                </p>
                                                <MaintenanceStatusBadge
                                                    status={activity.status}
                                                />
                                            </div>
                                            <p className="text-sm whitespace-pre-line text-foreground">
                                                {activity.description}
                                            </p>
                                            <p className="text-xs text-muted-foreground tabular-nums">
                                                {formatDateTime(
                                                    activity.activity_date,
                                                )}
                                                {Number(activity.cost) > 0 &&
                                                    ` · ${__('Cost: :amount', {
                                                        amount: formatRupiah(
                                                            activity.cost,
                                                        ),
                                                    })}`}
                                            </p>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Equipment Details')}
                            icon={<Package className="size-4" />}
                        >
                            {equipment ? (
                                <dl className="space-y-3 text-sm">
                                    <div>
                                        {can.viewEquipment ? (
                                            <Link
                                                href={equipmentShow(
                                                    equipment.id,
                                                )}
                                                className="font-medium text-foreground hover:underline"
                                            >
                                                {modelName ??
                                                    equipment.equipment_number}
                                            </Link>
                                        ) : (
                                            <p className="font-medium text-foreground">
                                                {modelName ??
                                                    equipment.equipment_number}
                                            </p>
                                        )}
                                        <p className="font-mono text-xs text-muted-foreground">
                                            {equipment.equipment_number}
                                        </p>
                                    </div>
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">
                                            {__('Serial Number')}
                                        </dt>
                                        <dd className="font-mono text-foreground">
                                            {equipment.serial_number || '—'}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">
                                            {__('Condition')}
                                        </dt>
                                        <dd className="text-foreground">
                                            {equipment.condition
                                                ? __(
                                                      conditionLabels[
                                                          equipment.condition
                                                      ] ?? equipment.condition,
                                                  )
                                                : '—'}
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
                            title={__('Costs')}
                            icon={<Wallet className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-2 gap-px bg-border">
                                <Metric
                                    label={__('Estimated Cost')}
                                    value={formatRupiah(
                                        maintenanceRequest.estimated_cost,
                                    )}
                                />
                                <Metric
                                    label={__('Actual Cost')}
                                    value={formatRupiah(
                                        maintenanceRequest.actual_cost,
                                    )}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Requester')}
                            icon={<User className="size-4" />}
                        >
                            {reporter ? (
                                <div className="text-sm">
                                    <p className="font-medium text-foreground">
                                        {reporter.name}
                                    </p>
                                    {reporter.emp_number && (
                                        <p className="font-mono text-xs text-muted-foreground">
                                            {reporter.emp_number}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    —
                                </p>
                            )}
                        </SectionCard>

                        {!maintenanceRequest.photo && (
                            <SectionCard
                                title={__('Attachment')}
                                icon={<ImageIcon className="size-4" />}
                            >
                                <p className="text-sm text-muted-foreground">
                                    {__('No photo was attached.')}
                                </p>
                            </SectionCard>
                        )}
                    </div>
                </div>
            </div>

            {can.update && (
                <ReportIssueModal
                    key={formKey}
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    equipmentOptions={equipmentOptions}
                    maintenanceRequest={maintenanceRequest}
                />
            )}

            <RespondModal
                key={`respond-${respondKey}`}
                response={response}
                onOpenChange={(open) => !open && setResponse(null)}
                requestId={maintenanceRequest.id}
            />

            <ActivityModal
                key={`activity-${activityKey}`}
                open={activityOpen}
                onOpenChange={setActivityOpen}
                requestId={maintenanceRequest.id}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Request')}
                description={__(
                    'Delete this maintenance request for ":equipment" with its work log and photo? This cannot be undone.',
                    { equipment: equipment?.equipment_number ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyRequest}
            />
        </>
    );
}

EquipmentMaintenanceShow.layout = {
    breadcrumbs: [
        { title: __('Equipment Maintenance'), href: maintenanceIndex() },
        { title: __('Detail'), href: '' },
    ],
};

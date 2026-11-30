import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Boxes,
    Building2,
    CalendarDays,
    FileText,
    Hand,
    Hash,
    MapPin,
    MonitorSmartphone,
    Pencil,
    Send,
    Tag,
    Trash2,
    User,
    Wallet,
    Wrench,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { formatRupiah } from '@/pages/research/components/academic-utils';
import { index as equipmentIndex } from '@/routes/equipment';
import { show as maintenanceRequestShow } from '@/routes/equipment-maintenance-requests';
import { show as modelShow } from '@/routes/equipment-models';
import { show as usageShow } from '@/routes/equipment-usages';
import type {
    Auth,
    Equipment,
    EquipmentCondition,
    EquipmentDistribution,
    EquipmentMaintenanceRequest,
    EquipmentModelOption,
    EquipmentStatus,
    EquipmentUsage,
} from '@/types';
import { EquipmentFormModal } from './components/equipment-form-modal';
import {
    EquipmentConditionBadge,
    EquipmentStatusBadge,
    modelLabel,
    RecordStatusBadge,
} from './components/equipment-utils';

type PageProps = {
    auth: Auth;
    equipment: Equipment;
    currentDistribution: EquipmentDistribution | null;
    distributions: EquipmentDistribution[];
    usages: EquipmentUsage[];
    maintenanceRequests: EquipmentMaintenanceRequest[];
    counts: {
        distributions: number;
        usages: number;
        maintenance_requests: number;
    };
    equipmentModels: EquipmentModelOption[];
    statuses: EquipmentStatus[];
    conditions: EquipmentCondition[];
};

/** A history row, linked when the viewer may open the record. */
function HistoryRow({
    href,
    title,
    meta,
    status,
}: {
    href?: string;
    title: ReactNode;
    meta: ReactNode;
    status: string;
}) {
    const body = (
        <>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                    {title}
                </p>
                <p className="truncate text-xs text-muted-foreground">{meta}</p>
            </div>
            <RecordStatusBadge status={status} />
        </>
    );

    return (
        <li>
            {href ? (
                <Link
                    href={href}
                    className="flex items-center gap-4 px-6 py-3 transition-colors hover:bg-muted/50"
                >
                    {body}
                </Link>
            ) : (
                <div className="flex items-center gap-4 px-6 py-3">{body}</div>
            )}
        </li>
    );
}

/** The centred line shown in a history card with nothing in it. */
function EmptyHistory({ children }: { children: ReactNode }) {
    return (
        <p className="px-6 py-8 text-center text-sm text-muted-foreground">
            {children}
        </p>
    );
}

/** Who or where a distribution placed the unit. */
function distributionTarget(distribution: EquipmentDistribution): string {
    return (
        distribution.employee?.name ?? distribution.room?.name ?? __('Unknown')
    );
}

export default function EquipmentShow({
    equipment,
    currentDistribution,
    distributions,
    usages,
    maintenanceRequests,
    counts,
    equipmentModels,
    statuses,
    conditions,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'equipment.manage');
    const mayOpenLoans = mayManage || can(auth, 'equipment.borrow');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const model = equipment.equipment_model;
    const hasRecords =
        counts.distributions + counts.usages + counts.maintenance_requests > 0;

    function destroyEquipment(): void {
        router.delete(EquipmentController.destroy.url(equipment.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <>
            <Head
                title={__('Equipment Detail: :number', {
                    number: equipment.equipment_number,
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={equipmentIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Equipment List')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <MonitorSmartphone className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {modelLabel(model)}
                            </h1>
                            <EquipmentStatusBadge status={equipment.status} />
                            <EquipmentConditionBadge
                                condition={equipment.condition}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5 font-mono">
                                <Hash className="size-3.5" />
                                {equipment.equipment_number}
                            </span>
                            {model?.equipment_category && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Tag className="size-3.5" />
                                    {model.equipment_category.name}
                                </span>
                            )}
                            {equipment.acquisition_date && (
                                <span className="inline-flex items-center gap-1.5 tabular-nums">
                                    <CalendarDays className="size-3.5" />
                                    {__('Acquired :date', {
                                        date: formatAttendanceDate(
                                            equipment.acquisition_date,
                                        ),
                                    })}
                                </span>
                            )}
                        </div>
                    </div>
                    {mayManage && (
                        <div className="flex shrink-0 items-center gap-2">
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
                                disabled={hasRecords}
                                title={
                                    hasRecords
                                        ? __(
                                              'Equipment with distribution, loan or maintenance records cannot be deleted.',
                                          )
                                        : undefined
                                }
                                onClick={() => setDeleteOpen(true)}
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                                {__('Delete')}
                            </Button>
                        </div>
                    )}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Value')}
                            icon={<Wallet className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3">
                                <Metric
                                    label={__('Acquisition Cost')}
                                    value={formatRupiah(
                                        equipment.acquisition_cost ?? null,
                                    )}
                                />
                                <Metric
                                    label={__('Residual Value')}
                                    value={formatRupiah(
                                        equipment.residual_value ?? null,
                                    )}
                                />
                                <Metric
                                    label={__('Useful Life')}
                                    value={
                                        equipment.useful_life
                                            ? __(':count years', {
                                                  count: equipment.useful_life,
                                              })
                                            : '—'
                                    }
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Distributions (:count)', {
                                count: counts.distributions,
                            })}
                            icon={<Send className="size-4" />}
                            flush
                        >
                            {distributions.length === 0 ? (
                                <EmptyHistory>
                                    {__(
                                        'This equipment has not been distributed.',
                                    )}
                                </EmptyHistory>
                            ) : (
                                <ul className="divide-y">
                                    {distributions.map((distribution) => (
                                        <HistoryRow
                                            key={distribution.id}
                                            title={distributionTarget(
                                                distribution,
                                            )}
                                            meta={
                                                distribution.returned_date
                                                    ? `${formatAttendanceDate(distribution.assigned_date)} – ${formatAttendanceDate(distribution.returned_date)}`
                                                    : __('Since :date', {
                                                          date: formatAttendanceDate(
                                                              distribution.assigned_date,
                                                          ),
                                                      })
                                            }
                                            status={distribution.status}
                                        />
                                    ))}
                                </ul>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Loans (:count)', {
                                count: counts.usages,
                            })}
                            icon={<Hand className="size-4" />}
                            flush
                        >
                            {usages.length === 0 ? (
                                <EmptyHistory>
                                    {__(
                                        'This equipment has not been borrowed.',
                                    )}
                                </EmptyHistory>
                            ) : (
                                <ul className="divide-y">
                                    {usages.map((usage) => (
                                        <HistoryRow
                                            key={usage.id}
                                            href={
                                                mayOpenLoans
                                                    ? usageShow.url(usage.id)
                                                    : undefined
                                            }
                                            title={
                                                usage.borrower?.name ??
                                                __('Unknown')
                                            }
                                            meta={`${formatAttendanceDate(usage.planned_start_date)} – ${formatAttendanceDate(usage.planned_return_date)}`}
                                            status={usage.status}
                                        />
                                    ))}
                                </ul>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Maintenance Requests (:count)', {
                                count: counts.maintenance_requests,
                            })}
                            icon={<Wrench className="size-4" />}
                            flush
                        >
                            {maintenanceRequests.length === 0 ? (
                                <EmptyHistory>
                                    {__(
                                        'No maintenance has been requested for this equipment.',
                                    )}
                                </EmptyHistory>
                            ) : (
                                <ul className="divide-y">
                                    {maintenanceRequests.map((request) => (
                                        <HistoryRow
                                            key={request.id}
                                            href={
                                                mayManage
                                                    ? maintenanceRequestShow.url(
                                                          request.id,
                                                      )
                                                    : undefined
                                            }
                                            title={request.problem_description}
                                            meta={[
                                                formatAttendanceDate(
                                                    request.report_date,
                                                ),
                                                request.reported_by_employee
                                                    ?.name,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                            status={request.status}
                                        />
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Current Holder')}
                            icon={<MapPin className="size-4" />}
                        >
                            {currentDistribution ? (
                                <div className="flex items-start gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                        {currentDistribution.employee ? (
                                            <User className="size-4" />
                                        ) : (
                                            <Building2 className="size-4" />
                                        )}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-foreground">
                                            {distributionTarget(
                                                currentDistribution,
                                            )}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {__('Since :date', {
                                                date: formatAttendanceDate(
                                                    currentDistribution.assigned_date,
                                                ),
                                            })}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {__(
                                        'Not assigned to anyone. It is in the equipment pool.',
                                    )}
                                </p>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Model')}
                            icon={<Boxes className="size-4" />}
                        >
                            {model ? (
                                <div className="space-y-4">
                                    <div>
                                        <Link
                                            href={modelShow(model.id)}
                                            className="text-sm font-medium text-foreground hover:underline"
                                        >
                                            {modelLabel(model)}
                                        </Link>
                                        <p className="text-xs text-muted-foreground">
                                            {[
                                                model.equipment_category?.name,
                                                model.manufacturer,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ') || '—'}
                                        </p>
                                    </div>
                                    {model.specification && (
                                        <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                                            {model.specification}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {__('Unknown')}
                                </p>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Identification')}
                            icon={<Hash className="size-4" />}
                        >
                            <dl className="space-y-4 text-sm">
                                <div className="flex items-start justify-between gap-4">
                                    <dt className="text-muted-foreground">
                                        {__('Equipment Number')}
                                    </dt>
                                    <dd className="text-right font-mono font-medium text-foreground">
                                        {equipment.equipment_number}
                                    </dd>
                                </div>
                                <div className="flex items-start justify-between gap-4">
                                    <dt className="text-muted-foreground">
                                        {__('Serial Number')}
                                    </dt>
                                    <dd className="text-right font-mono font-medium text-foreground">
                                        {equipment.serial_number || '—'}
                                    </dd>
                                </div>
                            </dl>
                        </SectionCard>

                        <SectionCard
                            title={__('Notes')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {equipment.notes || __('No notes.')}
                            </p>
                        </SectionCard>
                    </div>
                </div>
            </div>

            <EquipmentFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                equipment={equipment}
                equipmentModels={equipmentModels}
                statuses={statuses}
                conditions={conditions}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Equipment')}
                description={__(
                    'Delete equipment ":number"? Units that have distribution, loan or maintenance records cannot be deleted.',
                    { number: equipment.equipment_number },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyEquipment}
            />
        </>
    );
}

EquipmentShow.layout = {
    breadcrumbs: [
        { title: __('Equipment'), href: '#' },
        { title: __('Equipment List'), href: equipmentIndex() },
        { title: __('Detail'), href: '' },
    ],
};

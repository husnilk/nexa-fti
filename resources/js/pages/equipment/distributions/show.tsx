import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    CircleCheck,
    CircleX,
    DoorOpen,
    FileText,
    Hash,
    Monitor,
    PackageCheck,
    Pencil,
    Trash2,
    Undo2,
    User,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentDistributionController from '@/actions/App/Http/Controllers/EquipmentDistributionController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    DistributionStatusBadge,
    equipmentTitle,
} from '@/pages/equipment/usages/components/equipment-flow-utils';
import { show as equipmentShow } from '@/routes/equipment';
import { index as equipmentDistributionsIndex } from '@/routes/equipment-distributions';
import type {
    Auth,
    EquipmentDistributionOptions,
    EquipmentDistributionRecord,
} from '@/types';
import type { DistributionAction } from './components/distribution-actions';
import {
    DistributionActionDialogs,
    recipientName,
} from './components/distribution-actions';
import { DistributionFormModal } from './components/distribution-form-modal';

type PageProps = {
    auth: Auth;
    distribution: EquipmentDistributionRecord;
    /** Present while a manager may still edit the distribution. */
    options: EquipmentDistributionOptions | null;
};

export default function EquipmentDistributionShow({
    distribution,
    options,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayOpenEquipment =
        can(auth, 'equipment.view') || can(auth, 'equipment.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [action, setAction] = useState<DistributionAction | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const item = distribution.equipment;
    const title = equipmentTitle(item);
    const abilities = distribution.can;
    const mayEdit = abilities.edit && options !== null;
    const hasActions =
        abilities.respond || abilities.return || mayEdit || abilities.delete;

    function destroyDistribution(): void {
        router.delete(
            EquipmentDistributionController.destroy.url(distribution.id),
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
            <Head title={__('Distribution Detail: :title', { title })} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={equipmentDistributionsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Equipment Distributions')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <PackageCheck className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {title}
                            </h1>
                            <DistributionStatusBadge
                                status={distribution.status}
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
                            <span className="inline-flex items-center gap-1.5">
                                {distribution.room_id ? (
                                    <DoorOpen className="size-3.5" />
                                ) : (
                                    <User className="size-3.5" />
                                )}
                                {recipientName(distribution)}
                            </span>
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarDays className="size-3.5" />
                                {formatAttendanceDate(
                                    distribution.assigned_date,
                                )}
                            </span>
                        </div>
                    </div>
                    {hasActions && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {abilities.respond && (
                                <>
                                    <Button
                                        variant="outline"
                                        onClick={() => setAction('reject')}
                                        className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                                    >
                                        <CircleX className="size-4" />
                                        {__('Reject')}
                                    </Button>
                                    <Button
                                        onClick={() => setAction('accept')}
                                        className="cursor-pointer gap-2"
                                    >
                                        <CircleCheck className="size-4" />
                                        {__('Accept')}
                                    </Button>
                                </>
                            )}
                            {abilities.return && (
                                <Button
                                    onClick={() => setAction('return')}
                                    className="cursor-pointer gap-2"
                                >
                                    <Undo2 className="size-4" />
                                    {__('Record Return')}
                                </Button>
                            )}
                            {mayEdit && (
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
                            {abilities.delete && (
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
                            title={__('Distribution')}
                            icon={<PackageCheck className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3 [&_p:last-child]:text-base">
                                <Metric
                                    label={__('Assigned Date')}
                                    value={formatAttendanceDate(
                                        distribution.assigned_date,
                                    )}
                                />
                                <Metric
                                    label={__('Returned Date')}
                                    value={
                                        distribution.returned_date
                                            ? formatAttendanceDate(
                                                  distribution.returned_date,
                                              )
                                            : '—'
                                    }
                                />
                                <Metric
                                    label={__('Recipient Type')}
                                    value={
                                        distribution.room_id
                                            ? __('Room')
                                            : __('Employee')
                                    }
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={
                                distribution.status === 'rejected'
                                    ? __('Reason for Rejection')
                                    : __('Notes')
                            }
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {distribution.notes || (
                                    <span className="text-muted-foreground">
                                        {__('No notes.')}
                                    </span>
                                )}
                            </p>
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
                            title={__('Recipient')}
                            icon={
                                distribution.room_id ? (
                                    <DoorOpen className="size-4" />
                                ) : (
                                    <User className="size-4" />
                                )
                            }
                        >
                            {distribution.room ? (
                                <dl className="space-y-3 text-sm">
                                    <p className="font-medium text-foreground">
                                        {distribution.room.name}
                                        <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
                                            {distribution.room.code}
                                        </span>
                                    </p>
                                    <div className="flex items-center justify-between gap-3">
                                        <dt className="text-muted-foreground">
                                            {__('Responsible Employee')}
                                        </dt>
                                        <dd className="text-right text-foreground">
                                            {distribution.room
                                                .responsible_employee?.name ??
                                                '—'}
                                        </dd>
                                    </div>
                                </dl>
                            ) : distribution.employee ? (
                                <div className="space-y-1 text-sm">
                                    <p className="font-medium text-foreground">
                                        {distribution.employee.name}
                                    </p>
                                    {distribution.employee.emp_number && (
                                        <p className="font-mono text-xs text-muted-foreground">
                                            {distribution.employee.emp_number}
                                        </p>
                                    )}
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

            {options && (
                <DistributionFormModal
                    key={formKey}
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    distribution={distribution}
                    options={options}
                />
            )}

            <DistributionActionDialogs
                pending={action ? { distribution, action } : null}
                onClose={() => setAction(null)}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Distribution')}
                description={__(
                    'Delete the distribution of :equipment to :recipient? This cannot be undone.',
                    {
                        equipment: title,
                        recipient: recipientName(distribution),
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyDistribution}
            />
        </>
    );
}

EquipmentDistributionShow.layout = {
    breadcrumbs: [
        {
            title: __('Equipment Distributions'),
            href: equipmentDistributionsIndex(),
        },
        { title: __('Detail'), href: '' },
    ],
};

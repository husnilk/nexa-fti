import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Boxes,
    Factory,
    FileText,
    MonitorSmartphone,
    Pencil,
    Plus,
    Tag,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentModelController from '@/actions/App/Http/Controllers/EquipmentModelController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { show as equipmentShow } from '@/routes/equipment';
import { index as modelIndex } from '@/routes/equipment-models';
import type {
    Auth,
    Equipment,
    EquipmentCategory,
    EquipmentModel,
} from '@/types';
import { EquipmentFormModal } from '../components/equipment-form-modal';
import { EquipmentModelFormModal } from '../components/equipment-model-form-modal';
import {
    EquipmentConditionBadge,
    EquipmentStatusBadge,
} from '../components/equipment-utils';

type PageProps = {
    auth: Auth;
    equipmentModel: EquipmentModel;
    units: Equipment[];
    unitSummary: {
        total: number;
        available: number;
        in_use: number;
        maintenance: number;
    };
    categories: Pick<EquipmentCategory, 'id' | 'name'>[];
};

export default function EquipmentModelShow({
    equipmentModel,
    units,
    unitSummary,
    categories,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'equipment.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [unitFormOpen, setUnitFormOpen] = useState(false);
    const [unitFormKey, setUnitFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const hasUnits = units.length > 0;

    function destroyModel(): void {
        router.delete(EquipmentModelController.destroy.url(equipmentModel.id), {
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
                title={__('Equipment Model: :name', {
                    name: equipmentModel.model_name,
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={modelIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Equipment Models')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Boxes className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {equipmentModel.model_name}
                        </h1>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            {equipmentModel.brand && (
                                <span>{equipmentModel.brand}</span>
                            )}
                            {equipmentModel.equipment_category && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Tag className="size-3.5" />
                                    {equipmentModel.equipment_category.name}
                                </span>
                            )}
                            {equipmentModel.manufacturer && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Factory className="size-3.5" />
                                    {equipmentModel.manufacturer}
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
                                disabled={hasUnits}
                                title={
                                    hasUnits
                                        ? __(
                                              'A model that has equipment units cannot be deleted.',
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

                <SectionCard
                    title={__('Units')}
                    icon={<MonitorSmartphone className="size-4" />}
                    flush
                >
                    <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                        <Metric
                            label={__('Total Units')}
                            value={unitSummary.total}
                        />
                        <Metric
                            label={__('Available')}
                            value={unitSummary.available}
                        />
                        <Metric
                            label={__('In Use')}
                            value={unitSummary.in_use}
                        />
                        <Metric
                            label={__('Under Maintenance')}
                            value={unitSummary.maintenance}
                        />
                    </div>
                </SectionCard>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Equipment of This Model (:count)', {
                                count: units.length,
                            })}
                            icon={<MonitorSmartphone className="size-4" />}
                            flush
                            action={
                                mayManage && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            setUnitFormKey((key) => key + 1);
                                            setUnitFormOpen(true);
                                        }}
                                        className="cursor-pointer gap-1.5"
                                    >
                                        <Plus className="size-3.5" />
                                        {__('Add')}
                                    </Button>
                                )
                            }
                        >
                            {units.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__(
                                        'No equipment registered under this model yet.',
                                    )}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {units.map((unit) => (
                                        <li key={unit.id}>
                                            <Link
                                                href={equipmentShow(unit.id)}
                                                className="flex items-center gap-4 px-6 py-3 transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate font-mono text-sm font-medium text-foreground">
                                                        {unit.equipment_number}
                                                    </p>
                                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                                        {unit.serial_number
                                                            ? __(
                                                                  'S/N :serial',
                                                                  {
                                                                      serial: unit.serial_number,
                                                                  },
                                                              )
                                                            : __(
                                                                  'No serial number',
                                                              )}
                                                    </p>
                                                </div>
                                                <EquipmentConditionBadge
                                                    condition={unit.condition}
                                                />
                                                <EquipmentStatusBadge
                                                    status={unit.status}
                                                />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Model Details')}
                            icon={<Boxes className="size-4" />}
                        >
                            <dl className="space-y-4 text-sm">
                                {[
                                    [
                                        __('Category'),
                                        equipmentModel.equipment_category?.name,
                                    ],
                                    [__('Brand'), equipmentModel.brand],
                                    [
                                        __('Manufacturer'),
                                        equipmentModel.manufacturer,
                                    ],
                                    [
                                        __('Default Useful Life'),
                                        equipmentModel.default_useful_life
                                            ? __(':count years', {
                                                  count: equipmentModel.default_useful_life,
                                              })
                                            : null,
                                    ],
                                ].map(([label, value]) => (
                                    <div
                                        key={label}
                                        className="flex items-start justify-between gap-4"
                                    >
                                        <dt className="text-muted-foreground">
                                            {label}
                                        </dt>
                                        <dd className="text-right font-medium text-foreground">
                                            {value || '—'}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </SectionCard>

                        <SectionCard
                            title={__('Specification')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {equipmentModel.specification ||
                                    __('No specification provided.')}
                            </p>
                        </SectionCard>
                    </div>
                </div>
            </div>

            <EquipmentModelFormModal
                key={`model-${formKey}`}
                open={formOpen}
                onOpenChange={setFormOpen}
                equipmentModel={equipmentModel}
                categories={categories}
            />

            <EquipmentFormModal
                key={`unit-${unitFormKey}`}
                open={unitFormOpen}
                onOpenChange={setUnitFormOpen}
                equipment={null}
                equipmentModels={[equipmentModel]}
                statuses={['available', 'in_use', 'maintenance', 'disposed']}
                conditions={['excellent', 'good', 'fair', 'damaged', 'broken']}
                defaultModelId={equipmentModel.id}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Equipment Model')}
                description={__(
                    'Delete the model ":name"? Models that have equipment units or procurement records cannot be deleted.',
                    { name: equipmentModel.model_name },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyModel}
            />
        </>
    );
}

EquipmentModelShow.layout = {
    breadcrumbs: [
        { title: __('Equipment'), href: '#' },
        { title: __('Models'), href: modelIndex() },
        { title: __('Detail'), href: '' },
    ],
};

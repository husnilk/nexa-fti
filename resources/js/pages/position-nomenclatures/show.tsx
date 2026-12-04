import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    GraduationCap,
    Layers,
    Library,
    ListChecks,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import PositionNomenclatureClassificationController from '@/actions/App/Http/Controllers/Acl/PositionNomenclatureClassificationController';
import PositionNomenclatureController from '@/actions/App/Http/Controllers/Acl/PositionNomenclatureController';
import PositionNomenclatureResponsibilityController from '@/actions/App/Http/Controllers/Acl/PositionNomenclatureResponsibilityController';
import { SectionCard } from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { MasterDataRowActions } from '@/pages/employees/components/master-data-row-actions';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as organizationPositionsIndex } from '@/routes/organization-positions';
import { index as nomenclaturesIndex } from '@/routes/position-nomenclatures';
import type { Auth } from '@/types';
import { ClassificationFormModal } from './components/classification-form-modal';
import { NomenclatureFormModal } from './components/nomenclature-form-modal';
import type {
    NomenclatureClassification,
    NomenclatureResponsibility,
    PositionNomenclature,
} from './components/nomenclature-types';
import { ResponsibilityFormModal } from './components/responsibility-form-modal';

type PageProps = {
    auth: Auth;
    nomenclature: PositionNomenclature;
};

/** What a pending delete confirmation is about. */
type Deleting =
    | { kind: 'nomenclature' }
    | { kind: 'responsibility'; record: NomenclatureResponsibility }
    | { kind: 'classification'; record: NomenclatureClassification };

export default function PositionNomenclatureShow({ nomenclature }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'organization.manage');

    const responsibilities = nomenclature.responsibilities ?? [];
    const classifications = nomenclature.classifications ?? [];
    const isUsed = classifications.some(
        (classification) => (classification.histories_count ?? 0) > 0,
    );

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [dutyOpen, setDutyOpen] = useState(false);
    const [dutyKey, setDutyKey] = useState(0);
    const [editingDuty, setEditingDuty] =
        useState<NomenclatureResponsibility | null>(null);
    const [classificationOpen, setClassificationOpen] = useState(false);
    const [classificationKey, setClassificationKey] = useState(0);
    const [editingClassification, setEditingClassification] =
        useState<NomenclatureClassification | null>(null);
    const [deleting, setDeleting] = useState<Deleting | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    function openDuty(duty: NomenclatureResponsibility | null): void {
        setEditingDuty(duty);
        setDutyKey((key) => key + 1);
        setDutyOpen(true);
    }

    function openClassification(
        classification: NomenclatureClassification | null,
    ): void {
        setEditingClassification(classification);
        setClassificationKey((key) => key + 1);
        setClassificationOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        const url =
            deleting.kind === 'nomenclature'
                ? PositionNomenclatureController.destroy.url(nomenclature.id)
                : deleting.kind === 'responsibility'
                  ? PositionNomenclatureResponsibilityController.destroy.url(
                        deleting.record.id,
                    )
                  : PositionNomenclatureClassificationController.destroy.url(
                        deleting.record.id,
                    );

        router.delete(url, {
            preserveScroll: deleting.kind !== 'nomenclature',
            onStart: () => setDeleteProcessing(true),
            onFinish: () => {
                setDeleteProcessing(false);
                setDeleting(null);
            },
        });
    }

    const deleteCopy: Record<
        Deleting['kind'],
        { title: string; description: string }
    > = {
        nomenclature: {
            title: __('Delete Position Nomenclature'),
            description: __(
                'Delete ":name" with its duties and classifications? This cannot be undone.',
                { name: nomenclature.name },
            ),
        },
        responsibility: {
            title: __('Delete Duty'),
            description: __('Remove this duty? This cannot be undone.'),
        },
        classification: {
            title: __('Delete Classification'),
            description: __(
                'Delete the classification ":name"? This cannot be undone.',
                {
                    name:
                        deleting?.kind === 'classification'
                            ? deleting.record.name
                            : '',
                },
            ),
        },
    };

    return (
        <>
            <Head title={nomenclature.name} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={nomenclaturesIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Position Nomenclatures')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Library className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {nomenclature.name}
                            </h1>
                            <Badge variant="outline" className="font-mono">
                                {__('Grade :grade', {
                                    grade: nomenclature.grade,
                                })}
                            </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <ListChecks className="size-3.5" />
                                {__(':count duties', {
                                    count: responsibilities.length,
                                })}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Layers className="size-3.5" />
                                {__(':count classifications', {
                                    count: classifications.length,
                                })}
                            </span>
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
                                onClick={() =>
                                    setDeleting({ kind: 'nomenclature' })
                                }
                                disabled={isUsed}
                                title={
                                    isUsed
                                        ? __(
                                              'Recorded in staff classification histories',
                                          )
                                        : undefined
                                }
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                                {__('Delete')}
                            </Button>
                        </div>
                    )}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <SectionCard
                        title={__('Qualification')}
                        icon={<GraduationCap className="size-4" />}
                    >
                        <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                            {nomenclature.qualification || (
                                <span className="text-muted-foreground">
                                    {__('No qualification provided.')}
                                </span>
                            )}
                        </p>
                    </SectionCard>

                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Key Responsibilities / Duties')}
                            icon={<ListChecks className="size-4" />}
                            flush
                            action={
                                mayManage && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => openDuty(null)}
                                        className="cursor-pointer gap-1.5"
                                    >
                                        <Plus className="size-3.5" />
                                        {__('Add Duty')}
                                    </Button>
                                )
                            }
                        >
                            {responsibilities.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__('No responsibilities defined.')}
                                </p>
                            ) : (
                                <ol className="divide-y">
                                    {responsibilities.map((duty, index) => (
                                        <li
                                            key={duty.id}
                                            className="flex items-start gap-4 px-6 py-3"
                                        >
                                            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground tabular-nums">
                                                {index + 1}
                                            </span>
                                            <p className="min-w-0 flex-1 text-sm text-foreground">
                                                {duty.name}
                                            </p>
                                            {mayManage && (
                                                <MasterDataRowActions
                                                    onEdit={() =>
                                                        openDuty(duty)
                                                    }
                                                    onDelete={() =>
                                                        setDeleting({
                                                            kind: 'responsibility',
                                                            record: duty,
                                                        })
                                                    }
                                                />
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Classifications')}
                            icon={<Layers className="size-4" />}
                            flush
                            action={
                                mayManage && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => openClassification(null)}
                                        className="cursor-pointer gap-1.5"
                                    >
                                        <Plus className="size-3.5" />
                                        {__('Add Classification')}
                                    </Button>
                                )
                            }
                        >
                            {classifications.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__('No classifications.')}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {classifications.map((classification) => (
                                        <li
                                            key={classification.id}
                                            className="flex items-start gap-4 px-6 py-3"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="font-medium text-foreground">
                                                    {classification.name}
                                                </p>
                                                {classification.description && (
                                                    <p className="text-sm text-muted-foreground">
                                                        {
                                                            classification.description
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                                {__(':count staff records', {
                                                    count:
                                                        classification.histories_count ??
                                                        0,
                                                })}
                                            </span>
                                            {mayManage && (
                                                <MasterDataRowActions
                                                    onEdit={() =>
                                                        openClassification(
                                                            classification,
                                                        )
                                                    }
                                                    onDelete={() =>
                                                        setDeleting({
                                                            kind: 'classification',
                                                            record: classification,
                                                        })
                                                    }
                                                    deleteBlockedReason={
                                                        (classification.histories_count ??
                                                            0) > 0
                                                            ? __(
                                                                  'Recorded in staff classification histories',
                                                              )
                                                            : null
                                                    }
                                                />
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <NomenclatureFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                nomenclature={nomenclature}
            />

            <ResponsibilityFormModal
                key={`duty-${dutyKey}`}
                open={dutyOpen}
                onOpenChange={setDutyOpen}
                nomenclatureId={nomenclature.id}
                responsibility={editingDuty}
            />

            <ClassificationFormModal
                key={`classification-${classificationKey}`}
                open={classificationOpen}
                onOpenChange={setClassificationOpen}
                nomenclatureId={nomenclature.id}
                classification={editingClassification}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={deleting ? deleteCopy[deleting.kind].title : ''}
                description={
                    deleting ? deleteCopy[deleting.kind].description : ''
                }
                processing={deleteProcessing}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

PositionNomenclatureShow.layout = {
    breadcrumbs: [
        {
            title: __('Organization Positions'),
            href: organizationPositionsIndex(),
        },
        { title: __('Position Nomenclatures'), href: nomenclaturesIndex() },
        { title: __('Detail'), href: '' },
    ],
};

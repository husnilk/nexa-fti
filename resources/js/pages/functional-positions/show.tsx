import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Award,
    BarChart3,
    FileText,
    GraduationCap,
    Hash,
    History,
    Pencil,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import FunctionalPositionController from '@/actions/App/Http/Controllers/Acl/FunctionalPositionController';
import { Metric, SectionCard, StatusPill } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as functionalPositionsIndex } from '@/routes/functional-positions';
import { index as organizationPositionsIndex } from '@/routes/organization-positions';
import type { Auth } from '@/types';
import type { FunctionalPosition } from './components/functional-position-form-modal';
import {
    FunctionalPositionFormModal,
    usageOf,
} from './components/functional-position-form-modal';

type PageProps = {
    auth: Auth;
    functionalPosition: FunctionalPosition;
};

export default function FunctionalPositionShow({
    functionalPosition,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'organization.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const inUse = usageOf(functionalPosition) > 0;

    function destroyPosition(): void {
        router.delete(
            FunctionalPositionController.destroy.url(functionalPosition.id),
            {
                onStart: () => setIsDeleting(true),
                onFinish: () => setIsDeleting(false),
            },
        );
    }

    return (
        <>
            <Head title={functionalPosition.name} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={functionalPositionsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Functional Positions')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Award className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {functionalPosition.name}
                            </h1>
                            <StatusPill active={functionalPosition.is_active} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <Hash className="size-3.5" />
                                <span className="font-mono">
                                    {functionalPosition.code}
                                </span>
                            </span>
                            <span>
                                {__('Level :level', {
                                    level: functionalPosition.level,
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
                                onClick={() => setDeleteOpen(true)}
                                disabled={inUse}
                                title={
                                    inUse
                                        ? __(
                                              'Held by lecturers or recorded in employee histories',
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
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Scoring')}
                            icon={<BarChart3 className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-3 gap-px bg-border">
                                <Metric
                                    label={__('Level')}
                                    value={functionalPosition.level}
                                />
                                <Metric
                                    label={__('Grade')}
                                    value={functionalPosition.grade}
                                />
                                <Metric
                                    label={__('Job Value')}
                                    value={functionalPosition.job_value}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Description')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {functionalPosition.description || (
                                    <span className="text-muted-foreground">
                                        {__('No description provided.')}
                                    </span>
                                )}
                            </p>
                        </SectionCard>
                    </div>

                    <SectionCard
                        title={__('Usage')}
                        icon={<History className="size-4" />}
                        flush
                    >
                        <div className="grid gap-px bg-border">
                            <Metric
                                label={__('Lecturers holding it')}
                                value={
                                    <span className="inline-flex items-center gap-2">
                                        <GraduationCap className="size-4 text-muted-foreground" />
                                        {functionalPosition.lecturers_count ??
                                            0}
                                    </span>
                                }
                            />
                            <Metric
                                label={__('Employee history records')}
                                value={
                                    <span className="inline-flex items-center gap-2">
                                        <History className="size-4 text-muted-foreground" />
                                        {functionalPosition.histories_count ??
                                            0}
                                    </span>
                                }
                            />
                        </div>
                        {inUse && (
                            <p className="border-t px-6 py-3 text-xs text-muted-foreground">
                                {__(
                                    'A functional position in use cannot be deleted. Mark it inactive instead.',
                                )}
                            </p>
                        )}
                    </SectionCard>
                </div>
            </div>

            <FunctionalPositionFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                functionalPosition={functionalPosition}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Functional Position')}
                description={__(
                    'Delete the functional position ":name"? This cannot be undone.',
                    {
                        name: `${functionalPosition.code} — ${functionalPosition.name}`,
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyPosition}
            />
        </>
    );
}

FunctionalPositionShow.layout = {
    breadcrumbs: [
        {
            title: __('Organization Positions'),
            href: organizationPositionsIndex(),
        },
        {
            title: __('Functional Positions'),
            href: functionalPositionsIndex(),
        },
        { title: __('Detail'), href: '' },
    ],
};

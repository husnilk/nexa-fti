import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Briefcase,
    Building2,
    ChevronRight,
    FileText,
    GitBranch,
    ListChecks,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
    TrendingUp,
} from 'lucide-react';
import { useState } from 'react';
import PositionController from '@/actions/App/Http/Controllers/Acl/PositionController';
import PositionResponsibilityController from '@/actions/App/Http/Controllers/Acl/PositionResponsibilityController';
import { Metric, SectionCard, StatusPill } from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as organizationPositionsIndex } from '@/routes/organization-positions';
import {
    index as positionsIndex,
    show as positionShow,
} from '@/routes/positions';
import type { Auth } from '@/types';
import type {
    Position,
    PositionOption,
    PositionResponsibility,
} from '@/types/position';
import { PositionFormModal } from './components/position-form-modal';
import { positionDeleteBlockedReason } from './components/position-utils';
import { ResponsibilityFormModal } from './components/responsibility-form-modal';

type PageProps = {
    auth: Auth;
    position: Position;
    parentPositions: PositionOption[];
};

export default function PositionShow({ position, parentPositions }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'organization.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [responsibilityOpen, setResponsibilityOpen] = useState(false);
    const [responsibilityKey, setResponsibilityKey] = useState(0);
    const [editingResponsibility, setEditingResponsibility] =
        useState<PositionResponsibility | null>(null);
    const [deletingResponsibility, setDeletingResponsibility] =
        useState<PositionResponsibility | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const responsibilities = [...(position.responsibilities ?? [])].sort(
        (a, b) =>
            a.type === b.type
                ? a.order - b.order
                : a.type === 'primary'
                  ? -1
                  : 1,
    );
    const nextOrder =
        responsibilities.reduce((max, item) => Math.max(max, item.order), 0) +
        1;
    const children = position.children ?? [];
    const assignments = position.organization_positions ?? [];
    const blockedReason = positionDeleteBlockedReason(position);

    function openResponsibility(
        responsibility: PositionResponsibility | null,
    ): void {
        setEditingResponsibility(responsibility);
        setResponsibilityKey((key) => key + 1);
        setResponsibilityOpen(true);
    }

    function destroyPosition(): void {
        router.delete(PositionController.destroy.url(position.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    function destroyResponsibility(): void {
        if (!deletingResponsibility) {
            return;
        }

        router.delete(
            PositionResponsibilityController.destroy.url(
                deletingResponsibility.id,
            ),
            {
                preserveScroll: true,
                onStart: () => setIsDeleting(true),
                onFinish: () => {
                    setIsDeleting(false);
                    setDeletingResponsibility(null);
                },
            },
        );
    }

    return (
        <>
            <Head title={__('Position: :name', { name: position.name })} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={positionsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Positions')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Briefcase className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {position.name}
                            </h1>
                            <StatusPill active={Boolean(position.is_active)} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <GitBranch className="size-3.5" />
                                {position.parent ? (
                                    <Link
                                        href={positionShow(position.parent.id)}
                                        className="hover:text-foreground hover:underline"
                                    >
                                        {__('Under :name', {
                                            name: position.parent.name,
                                        })}
                                    </Link>
                                ) : (
                                    __('Top-level position')
                                )}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Building2 className="size-3.5" />
                                {__(':count organizations', {
                                    count: assignments.length,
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
                                disabled={blockedReason !== null}
                                title={blockedReason ?? undefined}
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
                            title={__('Scores')}
                            icon={<TrendingUp className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                                <Metric
                                    label={__('Grade')}
                                    value={position.grade}
                                />
                                <Metric
                                    label={__('Job Value')}
                                    value={position.job_value}
                                />
                                <Metric label={__('CG')} value={position.cg} />
                                <Metric
                                    label={__('SKP Point')}
                                    value={position.skp_point}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Responsibilities')}
                            icon={<ListChecks className="size-4" />}
                            flush
                            action={
                                mayManage && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => openResponsibility(null)}
                                        className="cursor-pointer gap-1.5"
                                    >
                                        <Plus className="size-3.5" />
                                        {__('Add')}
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
                                    {responsibilities.map((responsibility) => (
                                        <li
                                            key={responsibility.id}
                                            className="flex items-start gap-4 px-6 py-4"
                                        >
                                            <span className="mt-0.5 w-6 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                                                {responsibility.order}
                                            </span>
                                            <div className="min-w-0 flex-1 space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="font-medium text-foreground">
                                                        {responsibility.title}
                                                    </p>
                                                    <Badge
                                                        variant={
                                                            responsibility.type ===
                                                            'primary'
                                                                ? 'secondary'
                                                                : 'outline'
                                                        }
                                                        className="font-normal"
                                                    >
                                                        {responsibility.type ===
                                                        'primary'
                                                            ? __('Primary')
                                                            : __('Secondary')}
                                                    </Badge>
                                                </div>
                                                {responsibility.description && (
                                                    <p className="text-sm whitespace-pre-line text-muted-foreground">
                                                        {
                                                            responsibility.description
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            {mayManage && (
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        asChild
                                                    >
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label={__(
                                                                'Actions',
                                                            )}
                                                            className="size-8 shrink-0 cursor-pointer text-muted-foreground"
                                                        >
                                                            <MoreHorizontal className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="w-40"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                openResponsibility(
                                                                    responsibility,
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Pencil className="size-4" />
                                                            {__('Edit')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                setDeletingResponsibility(
                                                                    responsibility,
                                                                )
                                                            }
                                                            className="cursor-pointer text-destructive focus:text-destructive"
                                                        >
                                                            <Trash2 className="size-4" />
                                                            {__('Delete')}
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Qualification & Description')}
                            icon={<FileText className="size-4" />}
                        >
                            <dl className="grid gap-6 text-sm sm:grid-cols-2">
                                <div className="space-y-1">
                                    <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {__('Qualification')}
                                    </dt>
                                    <dd className="whitespace-pre-line text-foreground">
                                        {position.qualification || (
                                            <span className="text-muted-foreground">
                                                {__(
                                                    'No qualification provided.',
                                                )}
                                            </span>
                                        )}
                                    </dd>
                                </div>
                                <div className="space-y-1">
                                    <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {__('Description')}
                                    </dt>
                                    <dd className="whitespace-pre-line text-foreground">
                                        {position.description || (
                                            <span className="text-muted-foreground">
                                                {__('No description provided.')}
                                            </span>
                                        )}
                                    </dd>
                                </div>
                            </dl>
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Sub-positions')}
                            icon={<GitBranch className="size-4" />}
                            flush
                        >
                            {children.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__('No child positions found.')}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {children.map((child) => (
                                        <li key={child.id}>
                                            <Link
                                                href={positionShow(child.id)}
                                                className="flex items-center justify-between gap-3 px-6 py-3 text-sm transition-colors hover:bg-muted/50"
                                            >
                                                <span className="min-w-0 truncate font-medium text-foreground">
                                                    {child.name}
                                                </span>
                                                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Assigned Organizations')}
                            icon={<Building2 className="size-4" />}
                            flush
                        >
                            {assignments.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__(
                                        'Not assigned to any organization yet.',
                                    )}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {assignments.map((assignment) => (
                                        <li
                                            key={assignment.id}
                                            className="space-y-1 px-6 py-3 text-sm"
                                        >
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="min-w-0 truncate font-medium text-foreground">
                                                    {assignment.organization
                                                        ?.name ?? '—'}
                                                </span>
                                                <StatusPill
                                                    active={
                                                        assignment.is_active
                                                    }
                                                />
                                            </div>
                                            <p className="text-xs text-muted-foreground tabular-nums">
                                                {__(
                                                    'Grade :grade · Job value :value · CG :cg',
                                                    {
                                                        grade: assignment.grade,
                                                        value: assignment.job_value,
                                                        cg: assignment.cg,
                                                    },
                                                )}
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <PositionFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                position={position}
                parentPositions={parentPositions}
            />

            <ResponsibilityFormModal
                key={responsibilityKey}
                open={responsibilityOpen}
                onOpenChange={setResponsibilityOpen}
                positionId={position.id}
                responsibility={editingResponsibility}
                nextOrder={nextOrder}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Position')}
                description={__(
                    'Delete the position ":name"? Its responsibilities are removed too, and sub-positions move to the top level. This cannot be undone.',
                    { name: position.name },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyPosition}
            />

            <ConfirmDeleteDialog
                open={deletingResponsibility !== null}
                title={__('Delete Responsibility')}
                description={__(
                    'Delete the responsibility ":name"? This cannot be undone.',
                    { name: deletingResponsibility?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeletingResponsibility(null)}
                onConfirm={destroyResponsibility}
            />
        </>
    );
}

PositionShow.layout = {
    breadcrumbs: [
        {
            title: __('Organization Positions'),
            href: organizationPositionsIndex(),
        },
        { title: __('Positions'), href: positionsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

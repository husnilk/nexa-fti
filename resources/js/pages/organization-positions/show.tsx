import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Briefcase,
    Building2,
    ChevronRight,
    GitBranch,
    ListChecks,
    MoreHorizontal,
    Pencil,
    Scale,
    Trash2,
    Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import OrganizationPositionController from '@/actions/App/Http/Controllers/Acl/OrganizationPositionController';
import {
    EmptyState,
    Metric,
    SectionCard,
    StatusPill,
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { OrganizationPositionFormModal } from '@/pages/organization-positions/components/organization-position-form-modal';
import {
    index as organizationPositionsIndex,
    show as organizationPositionShow,
} from '@/routes/organization-positions';
import { show as organizationShow } from '@/routes/organizations';
import { show as positionShow } from '@/routes/positions';
import type { Auth } from '@/types';
import type {
    OrganizationOption,
    OrganizationPosition,
    PositionDefaultsOption,
} from '@/types/organization-position';

type PageProps = {
    auth: Auth;
    organizationPosition: OrganizationPosition;
    siblingPositions: OrganizationPosition[];
    organizations: OrganizationOption[];
    positions: PositionDefaultsOption[];
};

function can(auth: Auth, ability: string): boolean {
    return auth.permissions.includes(ability);
}

/** Signed difference between the organization value and the position default. */
function Difference({ value }: { value: number }) {
    return (
        <span
            className={cn(
                'inline-flex min-w-12 justify-center rounded-sm border px-2 py-0.5 text-xs font-medium tabular-nums',
                value === 0 && 'bg-muted text-muted-foreground',
                value > 0 && 'border-primary/20 bg-primary/10 text-primary',
                value < 0 &&
                    'border-destructive/20 bg-destructive/10 text-destructive',
            )}
        >
            {value > 0 ? `+${value}` : value}
        </span>
    );
}

function DetailRow({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <div>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-medium text-foreground">{children}</dd>
        </div>
    );
}

export default function OrganizationPositionShow({
    organizationPosition,
    siblingPositions,
    organizations,
    positions,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'organization.manage');

    const [isEditing, setIsEditing] = useState(false);
    const [editKey, setEditKey] = useState(0);
    const [isDeleting, setIsDeleting] = useState(false);

    const { organization, position } = organizationPosition;
    const responsibilities = position?.responsibilities ?? [];
    const positionName = position?.name ?? __('Position');

    const comparisons = [
        {
            label: __('Grade'),
            value: organizationPosition.grade,
            default: position?.grade ?? 0,
        },
        {
            label: __('Job Value'),
            value: organizationPosition.job_value,
            default: position?.job_value ?? 0,
        },
        {
            label: 'CG',
            value: organizationPosition.cg,
            default: position?.cg ?? 0,
        },
    ];

    function openEdit(): void {
        setEditKey((key) => key + 1);
        setIsEditing(true);
    }

    function destroyAssignment(): void {
        router.delete(
            OrganizationPositionController.destroy.url(organizationPosition.id),
            {
                onSuccess: () =>
                    toast.success(
                        __('Organization position deleted successfully.'),
                    ),
            },
        );
    }

    return (
        <>
            <Head
                title={__(':position at :organization', {
                    position: positionName,
                    organization: organization?.name ?? '',
                })}
            />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <Link
                    href={organizationPositionsIndex()}
                    className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />{' '}
                    {__('Back to Organization Positions')}
                </Link>

                {/* Hero */}
                <section className="overflow-hidden rounded-lg border border-t-4 border-t-primary bg-card shadow-xs">
                    <div className="flex flex-col gap-6 p-6 lg:flex-row lg:items-start lg:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                                <Briefcase className="size-6" />
                            </span>
                            <div className="min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                                        {positionName}
                                    </h1>
                                    <StatusPill
                                        active={organizationPosition.is_active}
                                    />
                                </div>
                                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Building2 className="size-4" />
                                    {organization ? (
                                        <>
                                            {__('Assigned to')}
                                            <Link
                                                href={organizationShow.url(
                                                    organization.id,
                                                )}
                                                className="font-medium text-primary hover:underline"
                                            >
                                                {organization.name}
                                            </Link>
                                        </>
                                    ) : (
                                        '-'
                                    )}
                                </p>
                            </div>
                        </div>

                        {mayManage && (
                            <div className="flex shrink-0 items-center gap-2">
                                <Button
                                    onClick={openEdit}
                                    className="cursor-pointer gap-2"
                                >
                                    <Pencil className="size-4" />
                                    {__('Edit')}
                                </Button>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            variant="outline"
                                            size="icon"
                                            aria-label={__('More actions')}
                                            className="cursor-pointer"
                                        >
                                            <MoreHorizontal className="size-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem
                                            onSelect={() => setIsDeleting(true)}
                                            className="cursor-pointer text-destructive focus:text-destructive"
                                        >
                                            <Trash2 className="size-4" />
                                            {__('Delete Organization Position')}
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-px border-t bg-border lg:grid-cols-4">
                        <Metric
                            label={__('Grade')}
                            value={organizationPosition.grade}
                        />
                        <Metric
                            label={__('Job Value')}
                            value={organizationPosition.job_value}
                        />
                        <Metric label="CG" value={organizationPosition.cg} />
                        <Metric
                            label={__('SKP Point')}
                            value={position?.skp_point ?? '-'}
                        />
                    </div>
                </section>

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        {/* Scoring comparison */}
                        <SectionCard
                            title={__('Scoring Comparison')}
                            icon={<Scale className="size-4" />}
                            flush
                        >
                            <table className="w-full border-collapse text-left">
                                <thead>
                                    <tr className={tableHeadRowClass}>
                                        <th className="px-6 py-3">
                                            {__('Metric')}
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            {__('This Organization')}
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            {__('Position Default')}
                                        </th>
                                        <th className="px-6 py-3 text-right">
                                            {__('Difference')}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-sm">
                                    {comparisons.map((row) => (
                                        <tr key={row.label}>
                                            <td className="px-6 py-3.5 font-medium text-foreground">
                                                {row.label}
                                            </td>
                                            <td className="px-4 py-3.5 text-right font-semibold text-foreground tabular-nums">
                                                {row.value}
                                            </td>
                                            <td className="px-4 py-3.5 text-right text-muted-foreground tabular-nums">
                                                {row.default}
                                            </td>
                                            <td className="px-6 py-3.5 text-right">
                                                <Difference
                                                    value={
                                                        row.value - row.default
                                                    }
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </SectionCard>

                        {/* Responsibilities */}
                        <SectionCard
                            title={__('Responsibilities')}
                            icon={<ListChecks className="size-4" />}
                            flush
                            action={
                                position && (
                                    <Button
                                        asChild
                                        size="sm"
                                        variant="outline"
                                        className="gap-1.5"
                                    >
                                        <Link
                                            href={positionShow.url(position.id)}
                                        >
                                            {__('Manage in Position')}
                                            <ChevronRight className="size-4" />
                                        </Link>
                                    </Button>
                                )
                            }
                        >
                            {responsibilities.length === 0 ? (
                                <EmptyState
                                    icon={<ListChecks className="size-6" />}
                                    title={__(
                                        'No responsibilities defined for this position yet.',
                                    )}
                                />
                            ) : (
                                <ol className="divide-y">
                                    {responsibilities.map((responsibility) => (
                                        <li
                                            key={responsibility.id}
                                            className="flex gap-4 px-6 py-4"
                                        >
                                            <span
                                                className={cn(
                                                    'flex size-7 shrink-0 items-center justify-center rounded-sm border text-xs font-semibold tabular-nums',
                                                    responsibility.type ===
                                                        'primary'
                                                        ? 'border-primary/20 bg-primary/10 text-primary'
                                                        : 'bg-muted text-muted-foreground',
                                                )}
                                            >
                                                {responsibility.order}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="font-medium text-foreground">
                                                    {responsibility.title}
                                                </p>
                                                {responsibility.description && (
                                                    <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                                                        {
                                                            responsibility.description
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <span className="shrink-0 text-xs text-muted-foreground">
                                                {responsibility.type ===
                                                'primary'
                                                    ? __('Primary')
                                                    : __('Secondary')}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6 lg:col-span-4">
                        {/* Organization */}
                        <SectionCard
                            title={__('Organization')}
                            icon={<Building2 className="size-4" />}
                        >
                            {organization ? (
                                <dl className="space-y-4 text-sm">
                                    <DetailRow label={__('Name')}>
                                        <Link
                                            href={organizationShow.url(
                                                organization.id,
                                            )}
                                            className="text-primary hover:underline"
                                        >
                                            {organization.name}
                                        </Link>
                                    </DetailRow>
                                    <DetailRow label={__('Code')}>
                                        {organization.code}
                                    </DetailRow>
                                    <DetailRow label={__('Type')}>
                                        {organization.organization_type
                                            ? __(':name (Level :level)', {
                                                  name: organization
                                                      .organization_type.name,
                                                  level: organization
                                                      .organization_type.level,
                                              })
                                            : '-'}
                                    </DetailRow>
                                    <DetailRow label={__('Parent')}>
                                        {organization.parent?.name ?? '-'}
                                    </DetailRow>
                                </dl>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    -
                                </p>
                            )}
                        </SectionCard>

                        {/* Position */}
                        <SectionCard
                            title={__('Position')}
                            icon={<GitBranch className="size-4" />}
                        >
                            {position ? (
                                <dl className="space-y-4 text-sm">
                                    <DetailRow label={__('Name')}>
                                        <Link
                                            href={positionShow.url(position.id)}
                                            className="text-primary hover:underline"
                                        >
                                            {position.name}
                                        </Link>
                                    </DetailRow>
                                    <DetailRow label={__('Reports to')}>
                                        {position.parent?.name ??
                                            __('Top-level position')}
                                    </DetailRow>
                                    <DetailRow label={__('Status')}>
                                        <StatusPill
                                            active={Boolean(position.is_active)}
                                        />
                                    </DetailRow>
                                </dl>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    -
                                </p>
                            )}
                        </SectionCard>

                        {/* Other positions in the same organization */}
                        <SectionCard
                            title={__('Other Positions in Organization')}
                            icon={<Users className="size-4" />}
                            flush
                        >
                            {siblingPositions.length === 0 ? (
                                <p className="px-6 py-6 text-sm text-muted-foreground">
                                    {__(
                                        'No other positions in this organization.',
                                    )}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {siblingPositions.map((sibling) => (
                                        <li key={sibling.id}>
                                            <Link
                                                href={organizationPositionShow.url(
                                                    sibling.id,
                                                )}
                                                className="group flex items-center justify-between gap-2 px-6 py-3 transition-colors hover:bg-muted/50"
                                            >
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-medium text-foreground">
                                                        {sibling.position
                                                            ?.name ?? '-'}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground tabular-nums">
                                                        {__(
                                                            'Grade :grade • JV :jv • CG :cg',
                                                            {
                                                                grade: sibling.grade,
                                                                jv: sibling.job_value,
                                                                cg: sibling.cg,
                                                            },
                                                        )}
                                                    </span>
                                                </span>
                                                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            {mayManage && (
                <OrganizationPositionFormModal
                    key={editKey}
                    open={isEditing}
                    onOpenChange={setIsEditing}
                    organizationPosition={organizationPosition}
                    organizations={organizations}
                    positions={positions}
                />
            )}

            <Dialog open={isDeleting} onOpenChange={setIsDeleting}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {__('Delete Organization Position')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Remove :position from :organization? This action cannot be undone.',
                                {
                                    position: positionName,
                                    organization: organization?.name ?? '',
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsDeleting(false)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={destroyAssignment}
                            className="cursor-pointer"
                        >
                            {__('Delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

OrganizationPositionShow.layout = {
    breadcrumbs: [
        { title: __('Configuration'), href: '#' },
        {
            title: __('Organization Positions'),
            href: organizationPositionsIndex(),
        },
        { title: __('Detail'), href: '' },
    ],
};

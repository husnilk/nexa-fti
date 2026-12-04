import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Briefcase,
    Building2,
    CalendarDays,
    ChevronRight,
    FileText,
    GitBranch,
    Hash,
    Network,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import {
    destroy as destroyOrganizationPositionAction,
    store as storeOrganizationPositionAction,
    update as updateOrganizationPositionAction,
} from '@/actions/App/Http/Controllers/Acl/OrganizationPositionController';
import InputError from '@/components/input-error';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { __, intlLocale } from '@/lib/i18n';
import { show as organizationPositionShow } from '@/routes/organization-positions';
import {
    index as organizationsIndex,
    show as organizationShow,
    structure as organizationsStructure,
} from '@/routes/organizations';
import type { Auth } from '@/types';

type AvailablePosition = {
    id: string;
    name: string;
    grade: number;
    job_value: number;
    cg: number;
    skp_point: number;
    is_active: boolean | number;
};

type OrganizationPosition = {
    id: number;
    organization_id: string;
    position_id: string;
    grade: number;
    job_value: number;
    cg: number;
    is_active: boolean;
    position?: AvailablePosition | null;
};

type Organization = {
    id: string;
    parent_id: string | null;
    name: string;
    code: string;
    is_active: boolean;
    description: string | null;
    parent?: Organization | null;
    children?: Organization[];
    organization_positions?: OrganizationPosition[];
    organization_type?: {
        id: string;
        name: string;
        level: number;
    } | null;
    created_at: string;
};

type OrganizationPositionForm = {
    organization_id: string;
    position_id: string;
    grade: number;
    job_value: number;
    cg: number;
    is_active: boolean;
};

type PageProps = {
    auth: Auth;
    organization: Organization;
    availablePositions: AvailablePosition[];
};

function toOrganizationPositionFormData(
    organizationId: string,
    organizationPosition?: OrganizationPosition | null,
): OrganizationPositionForm {
    return {
        organization_id: organizationId,
        position_id: organizationPosition?.position_id || '',
        grade: organizationPosition?.grade || 0,
        job_value: organizationPosition?.job_value || 0,
        cg: organizationPosition?.cg || 0,
        is_active: organizationPosition?.is_active ?? true,
    };
}

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'long',
    timeStyle: 'short',
});

export default function OrganizationShow({
    organization,
    availablePositions,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = auth.permissions.includes('organization.manage');

    const [isCreatingPosition, setIsCreatingPosition] = useState(false);
    const [editingOrganizationPosition, setEditingOrganizationPosition] =
        useState<OrganizationPosition | null>(null);
    const [deletingOrganizationPosition, setDeletingOrganizationPosition] =
        useState<OrganizationPosition | null>(null);

    const createForm = useForm<OrganizationPositionForm>(
        toOrganizationPositionFormData(organization.id),
    );
    const editForm = useForm<OrganizationPositionForm>(
        toOrganizationPositionFormData(organization.id),
    );

    const organizationPositions = organization.organization_positions || [];
    const children = organization.children || [];
    const assignedPositionIds = new Set(
        organizationPositions.map(
            (organizationPosition) => organizationPosition.position_id,
        ),
    );
    const creatablePositions = availablePositions.filter(
        (position) => !assignedPositionIds.has(position.id),
    );
    const editablePositions = availablePositions.filter(
        (position) =>
            !assignedPositionIds.has(position.id) ||
            position.id === editingOrganizationPosition?.position_id,
    );

    function applyPositionDefaults(
        positionId: string,
        currentData: OrganizationPositionForm,
        setData: (data: OrganizationPositionForm) => void,
    ): void {
        const selectedPosition = availablePositions.find(
            (position) => position.id === positionId,
        );

        setData({
            ...currentData,
            position_id: positionId,
            grade: selectedPosition?.grade ?? 0,
            job_value: selectedPosition?.job_value ?? 0,
            cg: selectedPosition?.cg ?? 0,
            is_active: Boolean(selectedPosition?.is_active ?? true),
        });
    }

    function submitCreateOrganizationPosition(
        event: FormEvent<HTMLFormElement>,
    ): void {
        event.preventDefault();

        createForm.post(storeOrganizationPositionAction.url(), {
            preserveScroll: true,
            onSuccess: () => {
                setIsCreatingPosition(false);
                createForm.reset();
                createForm.setData(
                    toOrganizationPositionFormData(organization.id),
                );
            },
        });
    }

    function openEditOrganizationPosition(
        organizationPosition: OrganizationPosition,
    ): void {
        setEditingOrganizationPosition(organizationPosition);
        editForm.setData(
            toOrganizationPositionFormData(
                organization.id,
                organizationPosition,
            ),
        );
        editForm.clearErrors();
    }

    function submitEditOrganizationPosition(
        event: FormEvent<HTMLFormElement>,
    ): void {
        event.preventDefault();

        if (!editingOrganizationPosition) {
            return;
        }

        editForm.patch(
            updateOrganizationPositionAction.url(
                editingOrganizationPosition.id,
            ),
            {
                preserveScroll: true,
                onSuccess: () => setEditingOrganizationPosition(null),
            },
        );
    }

    function destroyOrganizationPosition(): void {
        if (!deletingOrganizationPosition) {
            return;
        }

        router.delete(
            destroyOrganizationPositionAction.url(
                deletingOrganizationPosition.id,
            ),
            {
                preserveScroll: true,
                onSuccess: () => setDeletingOrganizationPosition(null),
            },
        );
    }

    return (
        <>
            <Head
                title={__('Organization: :name', { name: organization.name })}
            />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <Link
                    href={organizationsStructure()}
                    className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />{' '}
                    {__('Back to Organizations')}
                </Link>

                {/* Hero */}
                <section className="overflow-hidden rounded-lg border border-t-4 border-t-primary bg-card shadow-xs">
                    <div className="flex flex-col gap-6 p-6 lg:flex-row lg:items-start lg:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                                <Building2 className="size-6" />
                            </span>
                            <div className="min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                                        {organization.name}
                                    </h1>
                                    <StatusPill
                                        active={organization.is_active}
                                    />
                                </div>
                                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <GitBranch className="size-4" />
                                    {organization.parent ? (
                                        <>
                                            {__('Part of')}
                                            <Link
                                                href={organizationShow.url(
                                                    organization.parent.id,
                                                )}
                                                className="font-medium text-primary hover:underline"
                                            >
                                                {organization.parent.name}
                                            </Link>
                                        </>
                                    ) : (
                                        __('No parent organization')
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <Button asChild variant="outline">
                                <Link
                                    href={organizationsStructure()}
                                    className="gap-2"
                                >
                                    <Network className="size-4" />
                                    {__('Structure')}
                                </Link>
                            </Button>
                            {mayManage && (
                                <Button asChild>
                                    <Link
                                        href={organizationsIndex.url({
                                            query: { edit: organization.id },
                                        })}
                                        className="gap-2"
                                    >
                                        <Pencil className="size-4" />
                                        {__('Edit Organization')}
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-px border-t bg-border lg:grid-cols-4">
                        <Metric
                            label={__('Code')}
                            value={
                                <span className="text-base">
                                    {organization.code}
                                </span>
                            }
                        />
                        <Metric
                            label={__('Positions')}
                            value={organizationPositions.length}
                        />
                        <Metric
                            label={__('Active Positions')}
                            value={
                                organizationPositions.filter(
                                    (organizationPosition) =>
                                        organizationPosition.is_active,
                                ).length
                            }
                        />
                        <Metric
                            label={__('Sub-Organizations')}
                            value={children.length}
                        />
                    </div>
                </section>

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        {/* Positions */}
                        <SectionCard
                            title={__('Positions in Organization')}
                            icon={<Briefcase className="size-4" />}
                            flush
                            action={
                                mayManage && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            setIsCreatingPosition(true)
                                        }
                                        disabled={
                                            creatablePositions.length === 0
                                        }
                                        className="cursor-pointer gap-1.5"
                                    >
                                        <Plus className="size-4" />
                                        {__('Add Position')}
                                    </Button>
                                )
                            }
                        >
                            {organizationPositions.length === 0 ? (
                                <EmptyState
                                    icon={<Briefcase className="size-6" />}
                                    title={__(
                                        'No positions are currently assigned to this organization.',
                                    )}
                                />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[640px] border-collapse text-left">
                                        <thead>
                                            <tr className={tableHeadRowClass}>
                                                <th className="px-6 py-3">
                                                    {__('Position')}
                                                </th>
                                                <th className="px-4 py-3 text-right">
                                                    {__('Grade')}
                                                </th>
                                                <th className="px-4 py-3 text-right">
                                                    {__('Job Value')}
                                                </th>
                                                <th className="px-4 py-3 text-right">
                                                    CG
                                                </th>
                                                <th className="px-4 py-3 text-right">
                                                    SKP
                                                </th>
                                                <th className="px-6 py-3">
                                                    {__('Status')}
                                                </th>
                                                {mayManage && (
                                                    <th className="px-6 py-3">
                                                        <span className="sr-only">
                                                            {__('Actions')}
                                                        </span>
                                                    </th>
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y text-sm">
                                            {organizationPositions.map(
                                                (organizationPosition) => (
                                                    <tr
                                                        key={
                                                            organizationPosition.id
                                                        }
                                                        className="group transition-colors hover:bg-muted/40"
                                                    >
                                                        <td className="px-6 py-3.5 font-medium">
                                                            <Link
                                                                href={organizationPositionShow.url(
                                                                    organizationPosition.id,
                                                                )}
                                                                className="text-foreground hover:text-primary hover:underline"
                                                            >
                                                                {organizationPosition
                                                                    .position
                                                                    ?.name ||
                                                                    '-'}
                                                            </Link>
                                                        </td>
                                                        <td className="px-4 py-3.5 text-right font-semibold text-foreground tabular-nums">
                                                            {
                                                                organizationPosition.grade
                                                            }
                                                        </td>
                                                        <td className="px-4 py-3.5 text-right text-foreground/80 tabular-nums">
                                                            {
                                                                organizationPosition.job_value
                                                            }
                                                        </td>
                                                        <td className="px-4 py-3.5 text-right text-foreground/80 tabular-nums">
                                                            {
                                                                organizationPosition.cg
                                                            }
                                                        </td>
                                                        <td className="px-4 py-3.5 text-right text-foreground/80 tabular-nums">
                                                            {organizationPosition
                                                                .position
                                                                ?.skp_point ??
                                                                '-'}
                                                        </td>
                                                        <td className="px-6 py-3.5">
                                                            <StatusPill
                                                                active={
                                                                    organizationPosition.is_active
                                                                }
                                                            />
                                                        </td>
                                                        {mayManage && (
                                                            <td className="px-6 py-3.5">
                                                                <div className="flex items-center justify-end gap-0.5">
                                                                    <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        aria-label={__(
                                                                            'Edit',
                                                                        )}
                                                                        onClick={() =>
                                                                            openEditOrganizationPosition(
                                                                                organizationPosition,
                                                                            )
                                                                        }
                                                                        className="size-8 cursor-pointer text-muted-foreground hover:text-primary"
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                    </Button>
                                                                    <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        aria-label={__(
                                                                            'Remove',
                                                                        )}
                                                                        onClick={() =>
                                                                            setDeletingOrganizationPosition(
                                                                                organizationPosition,
                                                                            )
                                                                        }
                                                                        className="size-8 cursor-pointer text-muted-foreground hover:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                    </Button>
                                                                </div>
                                                            </td>
                                                        )}
                                                    </tr>
                                                ),
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </SectionCard>

                        {/* Description */}
                        <SectionCard
                            title={__('Description')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/80">
                                {organization.description || (
                                    <span className="text-muted-foreground italic">
                                        {__('No description provided.')}
                                    </span>
                                )}
                            </p>
                        </SectionCard>
                    </div>

                    <div className="space-y-6 lg:col-span-4">
                        {/* Details */}
                        <SectionCard
                            title={__('Organization Details')}
                            icon={<Building2 className="size-4" />}
                        >
                            <dl className="space-y-4 text-sm">
                                <div className="flex items-start gap-3">
                                    <Hash className="mt-0.5 size-4 text-muted-foreground" />
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            {__('Code')}
                                        </dt>
                                        <dd className="font-medium text-foreground">
                                            {organization.code}
                                        </dd>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <Network className="mt-0.5 size-4 text-muted-foreground" />
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            {__('Type')}
                                        </dt>
                                        <dd className="font-medium text-foreground">
                                            {organization.organization_type
                                                ? __(':name (Level :level)', {
                                                      name: organization
                                                          .organization_type
                                                          .name,
                                                      level: organization
                                                          .organization_type
                                                          .level,
                                                  })
                                                : '-'}
                                        </dd>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <CalendarDays className="mt-0.5 size-4 text-muted-foreground" />
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            {__('Created')}
                                        </dt>
                                        <dd className="font-medium text-foreground">
                                            {dateFormatter.format(
                                                new Date(
                                                    organization.created_at,
                                                ),
                                            )}
                                        </dd>
                                    </div>
                                </div>
                            </dl>
                        </SectionCard>

                        {/* Hierarchy */}
                        <SectionCard
                            title={__('Sub-Organizations')}
                            icon={<GitBranch className="size-4" />}
                        >
                            <ol className="space-y-1 text-sm">
                                {organization.parent && (
                                    <li>
                                        <Link
                                            href={organizationShow.url(
                                                organization.parent.id,
                                            )}
                                            className="flex items-center justify-between rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                        >
                                            {organization.parent.name}
                                            <ChevronRight className="size-4 text-muted-foreground" />
                                        </Link>
                                    </li>
                                )}
                                <li
                                    className={`rounded-md border-l-2 border-primary bg-primary/10 px-3 py-2 font-semibold text-primary ${
                                        organization.parent ? 'ml-4' : ''
                                    }`}
                                >
                                    {organization.name}
                                </li>
                                {children.map((child) => (
                                    <li
                                        key={child.id}
                                        className={
                                            organization.parent
                                                ? 'ml-8'
                                                : 'ml-4'
                                        }
                                    >
                                        <Link
                                            href={organizationShow.url(
                                                child.id,
                                            )}
                                            className="group flex items-center justify-between gap-2 rounded-md px-3 py-2 transition-colors hover:bg-muted"
                                        >
                                            <span className="min-w-0">
                                                <span className="block truncate text-foreground">
                                                    {child.name}
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    {child.code} •{' '}
                                                    {child.organization_type
                                                        ?.name || '-'}
                                                </span>
                                            </span>
                                            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                                        </Link>
                                    </li>
                                ))}
                            </ol>
                            {children.length === 0 && (
                                <p className="mt-3 text-xs text-muted-foreground">
                                    {__('No sub-organizations found.')}
                                </p>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <Dialog
                open={isCreatingPosition}
                onOpenChange={setIsCreatingPosition}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>
                            {__('Add Position to Organization')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Choose a position and adjust the organization-specific grade, job value, and CG values.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={submitCreateOrganizationPosition}
                        className="grid gap-5"
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="create_position_id">
                                {__('Position')}
                            </Label>
                            <Select
                                value={createForm.data.position_id}
                                onValueChange={(value) =>
                                    applyPositionDefaults(
                                        value,
                                        createForm.data,
                                        createForm.setData,
                                    )
                                }
                            >
                                <SelectTrigger id="create_position_id">
                                    <SelectValue
                                        placeholder={__('Select a position')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {creatablePositions.map((position) => (
                                        <SelectItem
                                            key={position.id}
                                            value={position.id}
                                        >
                                            {position.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError
                                message={createForm.errors.position_id}
                            />
                        </div>

                        <div className="grid gap-5 md:grid-cols-3">
                            <div className="grid gap-2">
                                <Label htmlFor="create_grade">
                                    {__('Grade')}
                                </Label>
                                <Input
                                    id="create_grade"
                                    type="number"
                                    value={createForm.data.grade}
                                    onChange={(event) =>
                                        createForm.setData(
                                            'grade',
                                            Number.parseInt(
                                                event.target.value,
                                            ) || 0,
                                        )
                                    }
                                />
                                <InputError message={createForm.errors.grade} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="create_job_value">
                                    {__('Job Value')}
                                </Label>
                                <Input
                                    id="create_job_value"
                                    type="number"
                                    value={createForm.data.job_value}
                                    onChange={(event) =>
                                        createForm.setData(
                                            'job_value',
                                            Number.parseInt(
                                                event.target.value,
                                            ) || 0,
                                        )
                                    }
                                />
                                <InputError
                                    message={createForm.errors.job_value}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="create_cg">CG</Label>
                                <Input
                                    id="create_cg"
                                    type="number"
                                    value={createForm.data.cg}
                                    onChange={(event) =>
                                        createForm.setData(
                                            'cg',
                                            Number.parseInt(
                                                event.target.value,
                                            ) || 0,
                                        )
                                    }
                                />
                                <InputError message={createForm.errors.cg} />
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-md border bg-muted/40 px-4 py-3">
                            <Switch
                                id="create_is_active"
                                checked={createForm.data.is_active}
                                onCheckedChange={(checked) =>
                                    createForm.setData('is_active', checked)
                                }
                            />
                            <div className="space-y-1">
                                <Label htmlFor="create_is_active">
                                    {__('Active status')}
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    {__(
                                        'Keep this enabled while the position is active in the organization.',
                                    )}
                                </p>
                            </div>
                        </div>
                        <InputError message={createForm.errors.is_active} />

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsCreatingPosition(false)}
                            >
                                {__('Cancel')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    createForm.processing ||
                                    creatablePositions.length === 0
                                }
                            >
                                {__('Save Position Assignment')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={editingOrganizationPosition !== null}
                onOpenChange={(open) =>
                    !open && setEditingOrganizationPosition(null)
                }
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>
                            {__('Edit Organization Position')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Update the position assignment values for this organization.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={submitEditOrganizationPosition}
                        className="grid gap-5"
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="edit_position_id">
                                {__('Position')}
                            </Label>
                            <Select
                                value={editForm.data.position_id}
                                onValueChange={(value) =>
                                    applyPositionDefaults(
                                        value,
                                        editForm.data,
                                        editForm.setData,
                                    )
                                }
                            >
                                <SelectTrigger id="edit_position_id">
                                    <SelectValue
                                        placeholder={__('Select a position')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {editablePositions.map((position) => (
                                        <SelectItem
                                            key={position.id}
                                            value={position.id}
                                        >
                                            {position.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={editForm.errors.position_id} />
                        </div>

                        <div className="grid gap-5 md:grid-cols-3">
                            <div className="grid gap-2">
                                <Label htmlFor="edit_grade">
                                    {__('Grade')}
                                </Label>
                                <Input
                                    id="edit_grade"
                                    type="number"
                                    value={editForm.data.grade}
                                    onChange={(event) =>
                                        editForm.setData(
                                            'grade',
                                            Number.parseInt(
                                                event.target.value,
                                            ) || 0,
                                        )
                                    }
                                />
                                <InputError message={editForm.errors.grade} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="edit_job_value">
                                    {__('Job Value')}
                                </Label>
                                <Input
                                    id="edit_job_value"
                                    type="number"
                                    value={editForm.data.job_value}
                                    onChange={(event) =>
                                        editForm.setData(
                                            'job_value',
                                            Number.parseInt(
                                                event.target.value,
                                            ) || 0,
                                        )
                                    }
                                />
                                <InputError
                                    message={editForm.errors.job_value}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="edit_cg">CG</Label>
                                <Input
                                    id="edit_cg"
                                    type="number"
                                    value={editForm.data.cg}
                                    onChange={(event) =>
                                        editForm.setData(
                                            'cg',
                                            Number.parseInt(
                                                event.target.value,
                                            ) || 0,
                                        )
                                    }
                                />
                                <InputError message={editForm.errors.cg} />
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-md border bg-muted/40 px-4 py-3">
                            <Switch
                                id="edit_is_active"
                                checked={editForm.data.is_active}
                                onCheckedChange={(checked) =>
                                    editForm.setData('is_active', checked)
                                }
                            />
                            <div className="space-y-1">
                                <Label htmlFor="edit_is_active">
                                    {__('Active status')}
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    {__(
                                        'Disable this when the position should no longer appear as active in the organization.',
                                    )}
                                </p>
                            </div>
                        </div>
                        <InputError message={editForm.errors.is_active} />

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    setEditingOrganizationPosition(null)
                                }
                            >
                                {__('Cancel')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={editForm.processing}
                            >
                                {__('Save changes')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={deletingOrganizationPosition !== null}
                onOpenChange={(open) =>
                    !open && setDeletingOrganizationPosition(null)
                }
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {__('Remove Position from Organization')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Are you sure you want to remove :name from this organization?',
                                {
                                    name:
                                        deletingOrganizationPosition?.position
                                            ?.name || __('this position'),
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                setDeletingOrganizationPosition(null)
                            }
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={destroyOrganizationPosition}
                        >
                            {__('Remove')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

OrganizationShow.layout = {
    breadcrumbs: [
        {
            title: __('Organizations'),
            href: organizationsStructure(),
        },
        {
            title: __('Detail'),
            href: '',
        },
    ],
};

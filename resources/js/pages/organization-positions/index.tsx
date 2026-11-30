import { Head, router, usePage } from '@inertiajs/react';
import {
    Briefcase,
    Building2,
    ChevronRight,
    MoreHorizontal,
    Network,
    Pencil,
    Plus,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import OrganizationPositionController from '@/actions/App/Http/Controllers/Acl/OrganizationPositionController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    SegmentedControl,
    Stat,
    StatGroup,
    StatusPill,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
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
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useDebounce } from '@/hooks/use-debounce';
import { __ } from '@/lib/i18n';
import { OrganizationPositionFormModal } from '@/pages/organization-positions/components/organization-position-form-modal';
import { PositionConfigurationMenu } from '@/pages/organization-positions/components/position-configuration-menu';
import {
    index as organizationPositionsIndex,
    show as organizationPositionShow,
} from '@/routes/organization-positions';
import type { Auth } from '@/types';
import type {
    OrganizationOption,
    OrganizationPosition,
    PositionDefaultsOption,
} from '@/types/organization-position';

type PageProps = {
    auth: Auth;
    organizationPositions: OrganizationPosition[];
    organizations: OrganizationOption[];
    positions: PositionDefaultsOption[];
    filters: {
        search?: string | null;
        organization_id?: string | null;
    };
};

type StatusFilter = 'all' | 'active' | 'inactive';

const ALL_ORGANIZATIONS = 'all';

function visitWithFilters(search: string, organizationId: string): void {
    router.get(
        organizationPositionsIndex(),
        {
            search: search || undefined,
            organization_id:
                organizationId === ALL_ORGANIZATIONS
                    ? undefined
                    : organizationId,
        },
        { preserveState: true, preserveScroll: true, replace: true },
    );
}

function can(auth: Auth, ability: string): boolean {
    return auth.permissions.includes(ability);
}

export default function OrganizationPositionsIndex({
    organizationPositions,
    organizations,
    positions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'organization.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<OrganizationPosition | null>(null);
    const [deleting, setDeleting] = useState<OrganizationPosition | null>(null);

    const [search, setSearch] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const debouncedSearch = useDebounce(search, 500);
    const currentSearch = filters.search || '';
    const currentOrganization = filters.organization_id || ALL_ORGANIZATIONS;

    useEffect(() => {
        if (debouncedSearch !== currentSearch) {
            visitWithFilters(debouncedSearch, currentOrganization);
        }
    }, [currentSearch, currentOrganization, debouncedSearch]);

    const visibleAssignments = organizationPositions.filter(
        (assignment) =>
            statusFilter === 'all' ||
            (statusFilter === 'active') === assignment.is_active,
    );

    const activeCount = organizationPositions.filter(
        (assignment) => assignment.is_active,
    ).length;
    const organizationCount = new Set(
        organizationPositions.map((assignment) => assignment.organization_id),
    ).size;
    const positionCount = new Set(
        organizationPositions.map((assignment) => assignment.position_id),
    ).size;

    const statusTabs: { value: StatusFilter; label: string; count: number }[] =
        [
            {
                value: 'all',
                label: __('All'),
                count: organizationPositions.length,
            },
            { value: 'active', label: __('Active'), count: activeCount },
            {
                value: 'inactive',
                label: __('Inactive'),
                count: organizationPositions.length - activeCount,
            },
        ];

    function openForm(assignment: OrganizationPosition | null): void {
        setEditing(assignment);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyAssignment(): void {
        if (!deleting) {
            return;
        }

        router.delete(OrganizationPositionController.destroy.url(deleting.id), {
            preserveScroll: true,
            onSuccess: () => {
                setDeleting(null);
                toast.success(
                    __('Organization position deleted successfully.'),
                );
            },
        });
    }

    const isFiltered =
        currentSearch !== '' || currentOrganization !== ALL_ORGANIZATIONS;

    return (
        <>
            <Head title={__('Organization Positions')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Organization Positions')}
                    description={__(
                        'Positions assigned to each organization, with the grade, job value and CG set per organization.',
                    )}
                    actions={
                        <>
                            <PositionConfigurationMenu current="organization-positions" />

                            {mayManage && (
                                <Button
                                    type="button"
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Organization Position')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Assignments')}
                        icon={<Briefcase className="size-5" />}
                        value={organizationPositions.length}
                        hint={__(':count active', { count: activeCount })}
                    />
                    <Stat
                        label={__('Organizations')}
                        icon={<Building2 className="size-5" />}
                        value={organizationCount}
                        hint={__('With at least one position')}
                    />
                    <Stat
                        label={__('Positions')}
                        icon={<ShieldCheck className="size-5" />}
                        value={positionCount}
                        hint={__('Used by at least one organization')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <div className="flex w-full flex-col gap-3 md:flex-row md:items-center">
                                <SearchInput
                                    value={search}
                                    onChange={setSearch}
                                    placeholder={__(
                                        'Search position or organization...',
                                    )}
                                />
                                <Select
                                    value={currentOrganization}
                                    onValueChange={(value) =>
                                        visitWithFilters(currentSearch, value)
                                    }
                                >
                                    <SelectTrigger
                                        aria-label={__('Organization')}
                                        className="w-full bg-background md:w-64"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={ALL_ORGANIZATIONS}>
                                            {__('All organizations')}
                                        </SelectItem>
                                        {organizations.map((organization) => (
                                            <SelectItem
                                                key={organization.id}
                                                value={organization.id}
                                            >
                                                {organization.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <SegmentedControl
                                value={statusFilter}
                                onChange={setStatusFilter}
                                options={statusTabs}
                            />
                        </>
                    }
                    footer={
                        visibleAssignments.length > 0 &&
                        __('Showing :count of :total organization positions', {
                            count: visibleAssignments.length,
                            total: organizationPositions.length,
                        })
                    }
                >
                    <table className="w-full min-w-[960px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Position')}</th>
                                <th className="px-6 py-3">
                                    {__('Organization')}
                                </th>
                                <th className="px-4 py-3 text-right">
                                    {__('Grade')}
                                </th>
                                <th className="px-4 py-3 text-right">
                                    {__('Job Value')}
                                </th>
                                <th className="px-4 py-3 text-right">CG</th>
                                <th className="px-4 py-3 text-right">
                                    {__('SKP Point')}
                                </th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {visibleAssignments.length === 0 ? (
                                <tr>
                                    <td colSpan={8}>
                                        <EmptyState
                                            icon={
                                                <Network className="size-6" />
                                            }
                                            title={
                                                organizationPositions.length ===
                                                    0 && !isFiltered
                                                    ? __(
                                                          'No organization positions yet',
                                                      )
                                                    : __(
                                                          'No organization positions match the filters',
                                                      )
                                            }
                                            description={
                                                organizationPositions.length ===
                                                    0 && !isFiltered
                                                    ? __(
                                                          'Assign the first position to an organization to get started.',
                                                      )
                                                    : __(
                                                          'Try another search or status.',
                                                      )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                visibleAssignments.map((assignment) => (
                                    <tr
                                        key={assignment.id}
                                        onClick={() =>
                                            router.visit(
                                                organizationPositionShow.url(
                                                    assignment.id,
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className={`flex size-9 shrink-0 items-center justify-center rounded-md border ${
                                                        assignment.is_active
                                                            ? 'border-primary/20 bg-primary/10 text-primary'
                                                            : 'bg-muted text-muted-foreground'
                                                    }`}
                                                >
                                                    <Briefcase className="size-4" />
                                                </span>
                                                <p className="truncate font-medium text-foreground">
                                                    {assignment.position
                                                        ?.name ?? '-'}
                                                </p>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="truncate text-foreground/80">
                                                {assignment.organization
                                                    ?.name ?? '-'}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {assignment.organization?.code}
                                            </p>
                                        </td>
                                        <td className="px-4 py-4 text-right tabular-nums">
                                            <span className="font-semibold text-foreground">
                                                {assignment.grade}
                                            </span>
                                        </td>
                                        <td className="px-4 py-4 text-right text-foreground/80 tabular-nums">
                                            {assignment.job_value}
                                        </td>
                                        <td className="px-4 py-4 text-right text-foreground/80 tabular-nums">
                                            {assignment.cg}
                                        </td>
                                        <td className="px-4 py-4 text-right text-foreground/80 tabular-nums">
                                            {assignment.position?.skp_point ??
                                                '-'}
                                        </td>
                                        <td className="px-6 py-4">
                                            <StatusPill
                                                active={assignment.is_active}
                                            />
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="flex items-center justify-end gap-1">
                                                {mayManage && (
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger
                                                            asChild
                                                        >
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                aria-label={__(
                                                                    'Actions for :name',
                                                                    {
                                                                        name:
                                                                            assignment
                                                                                .position
                                                                                ?.name ??
                                                                            '',
                                                                    },
                                                                )}
                                                                className="size-8 cursor-pointer text-muted-foreground"
                                                            >
                                                                <MoreHorizontal className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent
                                                            align="end"
                                                            className="w-44"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    openForm(
                                                                        assignment,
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
                                                                    setDeleting(
                                                                        assignment,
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
                                                <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            {mayManage && (
                <OrganizationPositionFormModal
                    key={formKey}
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    organizationPosition={editing}
                    organizations={organizations}
                    positions={positions}
                />
            )}

            <Dialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {__('Delete Organization Position')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Remove :position from :organization? This action cannot be undone.',
                                {
                                    position: deleting?.position?.name ?? '',
                                    organization:
                                        deleting?.organization?.name ?? '',
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeleting(null)}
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

OrganizationPositionsIndex.layout = {
    breadcrumbs: [
        { title: __('Configuration'), href: '#' },
        {
            title: __('Organization Positions'),
            href: organizationPositionsIndex(),
        },
    ],
};

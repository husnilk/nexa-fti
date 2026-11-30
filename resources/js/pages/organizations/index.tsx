import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Building2,
    ChevronRight,
    GitBranch,
    Layers,
    MoreHorizontal,
    Network,
    Pencil,
    Plus,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import OrganizationController from '@/actions/App/Http/Controllers/Acl/OrganizationController';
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
import { useDebounce } from '@/hooks/use-debounce';
import { __, intlLocale } from '@/lib/i18n';
import { OrganizationFormModal } from '@/pages/organizations/components/organization-form-modal';
import { index as organizationTypesIndex } from '@/routes/organization-types';
import {
    index as organizationsIndex,
    show as organizationShow,
    structure as organizationsStructure,
} from '@/routes/organizations';
import type { Auth } from '@/types';
import type {
    Organization,
    OrganizationTypeOption,
} from '@/types/organization';

type PageProps = {
    auth: Auth;
    organizations: Organization[];
    parentOrganizations: Organization[];
    organizationTypes: OrganizationTypeOption[];
    filters: {
        search?: string;
    };
};

type StatusFilter = 'all' | 'active' | 'inactive';

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
});

function can(auth: Auth, ability: string): boolean {
    return auth.permissions.includes(ability);
}

export default function OrganizationsIndex({
    organizations,
    parentOrganizations,
    organizationTypes,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const editQueryOrganizationId =
        typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('edit')
            : null;
    const initialEditingOrganization = editQueryOrganizationId
        ? organizations.find(
              (organization) => organization.id === editQueryOrganizationId,
          ) || null
        : null;
    const [formOpen, setFormOpen] = useState(
        initialEditingOrganization !== null,
    );
    const [formKey, setFormKey] = useState(0);
    const [editingOrganization, setEditingOrganization] =
        useState<Organization | null>(initialEditingOrganization);
    const [deletingOrganization, setDeletingOrganization] =
        useState<Organization | null>(null);

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 500);
    const currentSearchFilter = filters.search || '';

    useEffect(() => {
        if (debouncedSearch !== currentSearchFilter) {
            router.get(
                organizationsIndex(),
                { search: debouncedSearch },
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }
    }, [currentSearchFilter, debouncedSearch]);

    useEffect(() => {
        if (!editQueryOrganizationId) {
            return;
        }

        const searchParams = new URLSearchParams(window.location.search);
        searchParams.delete('edit');

        const nextQuery = searchParams.toString();
        const nextUrl = nextQuery
            ? `${window.location.pathname}?${nextQuery}`
            : window.location.pathname;

        window.history.replaceState({}, '', nextUrl);
    }, [editQueryOrganizationId]);

    const mayManage = can(auth, 'organization.manage');
    const parentOptions = parentOrganizations.map(({ id, name }) => ({
        id,
        name,
    }));

    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const activeCount = organizations.filter(
        (organization) => organization.is_active,
    ).length;
    const rootCount = organizations.filter(
        (organization) => organization.parent_id === null,
    ).length;
    const visibleOrganizations = organizations.filter(
        (organization) =>
            statusFilter === 'all' ||
            (statusFilter === 'active') === organization.is_active,
    );
    const statusTabs: { value: StatusFilter; label: string; count: number }[] =
        [
            { value: 'all', label: __('All'), count: organizations.length },
            { value: 'active', label: __('Active'), count: activeCount },
            {
                value: 'inactive',
                label: __('Inactive'),
                count: organizations.length - activeCount,
            },
        ];

    function openForm(organization: Organization | null): void {
        setEditingOrganization(organization);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyOrganization(): void {
        if (!deletingOrganization) {
            return;
        }

        router.delete(
            OrganizationController.destroy.url(deletingOrganization.id),
            {
                preserveScroll: true,
                onSuccess: () => setDeletingOrganization(null),
            },
        );
    }

    return (
        <>
            <Head title={__('Organizations')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Organizations')}
                    description={__(
                        'Manage institutional units, their hierarchy, and active status.',
                    )}
                    actions={
                        <>
                            <Button asChild variant="outline">
                                <Link
                                    href={organizationsStructure()}
                                    className="gap-2"
                                >
                                    <Network className="size-4" />
                                    {__('View Structure')}
                                </Link>
                            </Button>

                            {mayManage && (
                                <Button asChild variant="outline">
                                    <Link
                                        href={organizationTypesIndex()}
                                        className="gap-2"
                                    >
                                        <Layers className="size-4" />
                                        {__('Manage Types')}
                                    </Link>
                                </Button>
                            )}

                            {mayManage && (
                                <Button
                                    type="button"
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Organization')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Total organizations')}
                        icon={<Building2 className="size-5" />}
                        value={organizations.length}
                        hint={__(':count active', { count: activeCount })}
                    />
                    <Stat
                        label={__('Active organizations')}
                        icon={<ShieldCheck className="size-5" />}
                        value={activeCount}
                        hint={__(':count inactive', {
                            count: organizations.length - activeCount,
                        })}
                    />
                    <Stat
                        label={__('Root organizations')}
                        icon={<GitBranch className="size-5" />}
                        value={rootCount}
                        hint={__('Without a parent organization')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search organizations...')}
                            />
                            <SegmentedControl
                                value={statusFilter}
                                onChange={setStatusFilter}
                                options={statusTabs}
                            />
                        </>
                    }
                    footer={
                        visibleOrganizations.length > 0 &&
                        __('Showing :count of :total organizations', {
                            count: visibleOrganizations.length,
                            total: organizations.length,
                        })
                    }
                >
                    <table className="w-full min-w-[880px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">
                                    {__('Organization')}
                                </th>
                                <th className="px-6 py-3">{__('Code')}</th>
                                <th className="px-6 py-3">{__('Type')}</th>
                                <th className="px-6 py-3">{__('Parent')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="px-6 py-3">{__('Created')}</th>
                                <th className="px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {visibleOrganizations.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={
                                                <Building2 className="size-6" />
                                            }
                                            title={
                                                organizations.length === 0 &&
                                                !currentSearchFilter
                                                    ? __('No organizations yet')
                                                    : __(
                                                          'No organizations found matching your search.',
                                                      )
                                            }
                                            description={
                                                organizations.length === 0 &&
                                                !currentSearchFilter
                                                    ? __(
                                                          'Add the first organization to get started.',
                                                      )
                                                    : __(
                                                          'Try another search or status.',
                                                      )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                visibleOrganizations.map((organization) => (
                                    <tr
                                        key={organization.id}
                                        onClick={() =>
                                            router.visit(
                                                organizationShow.url(
                                                    organization.id,
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className={`flex size-9 shrink-0 items-center justify-center rounded-md border ${
                                                        organization.is_active
                                                            ? 'border-primary/20 bg-primary/10 text-primary'
                                                            : 'bg-muted text-muted-foreground'
                                                    }`}
                                                >
                                                    <Building2 className="size-4" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {organization.name}
                                                    </p>
                                                    <p className="line-clamp-1 max-w-sm text-xs text-muted-foreground">
                                                        {organization.description ||
                                                            __(
                                                                'No description provided.',
                                                            )}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <code className="rounded-sm border bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">
                                                {organization.code}
                                            </code>
                                        </td>
                                        <td className="px-6 py-4 text-foreground/80">
                                            {organization.organization_type
                                                ?.name ?? (
                                                <span className="text-muted-foreground">
                                                    —
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-foreground/80">
                                            {organization.parent?.name ?? (
                                                <span className="text-muted-foreground">
                                                    —
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <StatusPill
                                                    active={
                                                        organization.is_active
                                                    }
                                                />
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {dateFormatter.format(
                                                new Date(
                                                    organization.created_at,
                                                ),
                                            )}
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(event) =>
                                                event.stopPropagation()
                                            }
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
                                                                        name: organization.name,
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
                                                                        organization,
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
                                                                    setDeletingOrganization(
                                                                        organization,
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
                <OrganizationFormModal
                    key={formKey}
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    organization={editingOrganization}
                    organizationTypes={organizationTypes}
                    parentOptions={parentOptions}
                />
            )}

            <Dialog
                open={deletingOrganization !== null}
                onOpenChange={(open) => !open && setDeletingOrganization(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Delete Organization')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Are you sure you want to delete :name? This action cannot be undone and will also delete all child organizations.',
                                { name: deletingOrganization?.name ?? '' },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeletingOrganization(null)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={destroyOrganization}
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

OrganizationsIndex.layout = {
    breadcrumbs: [
        {
            title: __('Organizations'),
            href: organizationsStructure(),
        },
        {
            title: __('List'),
            href: organizationsIndex(),
        },
    ],
};

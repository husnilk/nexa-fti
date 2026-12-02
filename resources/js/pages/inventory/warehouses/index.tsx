import { Head, router } from '@inertiajs/react';
import {
    Boxes,
    CircleSlash,
    Eye,
    MoreHorizontal,
    Package,
    Pencil,
    Plus,
    Trash2,
    Warehouse as WarehouseIcon,
} from 'lucide-react';
import { useState } from 'react';
import WarehouseController from '@/actions/App/Http/Controllers/Inventory/WarehouseController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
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
import { __ } from '@/lib/i18n';
import { EmployeeStatusBadge } from '@/pages/employees/components/employee-status-badge';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { WarehouseFormModal } from '@/pages/inventory/warehouses/components/warehouse-form-modal';
import { stock as stockIndex } from '@/routes/inventory';
import type { WarehouseListEntry } from '@/types';

type PageProps = {
    warehouses: WarehouseListEntry[];
    organizations: { id: string; name: string }[];
};

type StatusFilter = 'all' | 'active' | 'inactive';

const numberFormatter = new Intl.NumberFormat();

function stockUnits(warehouse: {
    inventories_sum_quantity: number | string | null;
}): number {
    return Number(warehouse.inventories_sum_quantity ?? 0);
}

export default function WarehouseIndex({
    warehouses,
    organizations,
}: PageProps) {
    const [search, setSearch] = useState('');
    const [organizationFilter, setOrganizationFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingWarehouse, setEditingWarehouse] =
        useState<WarehouseListEntry | null>(null);
    const [deletingWarehouse, setDeletingWarehouse] =
        useState<WarehouseListEntry | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const searchTerm = search.trim().toLowerCase();

    const warehouseOrganizations = organizations.filter((organization) =>
        warehouses.some(
            (warehouse) => warehouse.organization_id === organization.id,
        ),
    );

    const filteredWarehouses = warehouses.filter((warehouse) => {
        const matchesSearch =
            searchTerm === '' ||
            warehouse.name.toLowerCase().includes(searchTerm) ||
            warehouse.code.toLowerCase().includes(searchTerm);
        const matchesOrganization =
            organizationFilter === 'all' ||
            warehouse.organization_id === organizationFilter;
        const matchesStatus =
            statusFilter === 'all' ||
            (statusFilter === 'active' && warehouse.is_active) ||
            (statusFilter === 'inactive' && !warehouse.is_active);

        return matchesSearch && matchesOrganization && matchesStatus;
    });

    const hasActiveFilters =
        searchTerm !== '' ||
        organizationFilter !== 'all' ||
        statusFilter !== 'all';

    function resetFilters(): void {
        setSearch('');
        setOrganizationFilter('all');
        setStatusFilter('all');
    }

    function confirmDelete(): void {
        if (!deletingWarehouse) {
            return;
        }

        router.delete(WarehouseController.destroy.url(deletingWarehouse.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeletingWarehouse(null),
        });
    }

    function visit(warehouse: WarehouseListEntry): void {
        router.visit(WarehouseController.show.url(warehouse.id));
    }

    return (
        <>
            <Head title={__('Warehouses')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<WarehouseIcon />}
                    title={__('Warehouses')}
                    description={__(
                        'Manage storage locations and organizational units.',
                    )}
                    actions={
                        <Button
                            onClick={() => setIsCreateOpen(true)}
                            className="cursor-pointer gap-2"
                        >
                            <Plus className="size-4" />
                            {__('Add Warehouse')}
                        </Button>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Warehouses')}
                        icon={<WarehouseIcon className="size-5" />}
                        value={warehouses.length}
                    />
                    <Stat
                        label={__('Active')}
                        icon={<Package className="size-5" />}
                        value={warehouses.filter((w) => w.is_active).length}
                    />
                    <Stat
                        label={__('Inactive')}
                        icon={<CircleSlash className="size-5" />}
                        value={warehouses.filter((w) => !w.is_active).length}
                    />
                    <Stat
                        label={__('Units in Stock')}
                        icon={<Boxes className="size-5" />}
                        value={numberFormatter.format(
                            warehouses.reduce(
                                (total, warehouse) =>
                                    total + stockUnits(warehouse),
                                0,
                            ),
                        )}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search warehouses...')}
                            />
                            <div className="flex flex-wrap items-center gap-2">
                                <Select
                                    value={organizationFilter}
                                    onValueChange={setOrganizationFilter}
                                >
                                    <SelectTrigger
                                        className="w-48"
                                        aria-label={__('Organization')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Organizations')}
                                        </SelectItem>
                                        {warehouseOrganizations.map(
                                            (organization) => (
                                                <SelectItem
                                                    key={organization.id}
                                                    value={organization.id}
                                                >
                                                    {organization.name}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>
                                <Select
                                    value={statusFilter}
                                    onValueChange={(value) =>
                                        setStatusFilter(value as StatusFilter)
                                    }
                                >
                                    <SelectTrigger
                                        className="w-36"
                                        aria-label={__('Status')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Statuses')}
                                        </SelectItem>
                                        <SelectItem value="active">
                                            {__('Active')}
                                        </SelectItem>
                                        <SelectItem value="inactive">
                                            {__('Inactive')}
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                {hasActiveFilters && (
                                    <Button
                                        variant="ghost"
                                        onClick={resetFilters}
                                        className="cursor-pointer"
                                    >
                                        {__('Reset')}
                                    </Button>
                                )}
                            </div>
                        </>
                    }
                    footer={
                        filteredWarehouses.length > 0 &&
                        __('Showing :count of :total warehouses', {
                            count: filteredWarehouses.length,
                            total: warehouses.length,
                        })
                    }
                >
                    <table className="w-full min-w-[860px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Warehouse')}</th>
                                <th className="px-6 py-3">{__('Code')}</th>
                                <th className="px-6 py-3">
                                    {__('Organization')}
                                </th>
                                <th className="px-6 py-3 text-right">
                                    {__('Items')}
                                </th>
                                <th className="px-6 py-3 text-right">
                                    {__('Units')}
                                </th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {filteredWarehouses.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        {warehouses.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <WarehouseIcon className="size-6" />
                                                }
                                                title={__('No warehouses yet')}
                                                action={
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            setIsCreateOpen(
                                                                true,
                                                            )
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Warehouse')}
                                                    </Button>
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <WarehouseIcon className="size-6" />
                                                }
                                                title={__(
                                                    'No warehouses found matching the filters.',
                                                )}
                                                action={
                                                    <Button
                                                        variant="outline"
                                                        onClick={resetFilters}
                                                        className="cursor-pointer"
                                                    >
                                                        {__('Reset filters')}
                                                    </Button>
                                                }
                                            />
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                filteredWarehouses.map((warehouse) => (
                                    <tr
                                        key={warehouse.id}
                                        onClick={() => visit(warehouse)}
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                                    <WarehouseIcon className="size-4" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {warehouse.name}
                                                    </p>
                                                    {warehouse.description && (
                                                        <p className="max-w-xs truncate text-xs text-muted-foreground">
                                                            {
                                                                warehouse.description
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground">
                                            {warehouse.code}
                                        </td>
                                        <td className="px-6 py-4 text-muted-foreground">
                                            {warehouse.organization?.name ??
                                                '—'}
                                        </td>
                                        <td className="px-6 py-4 text-right text-muted-foreground tabular-nums">
                                            {numberFormatter.format(
                                                warehouse.inventories_count,
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right font-medium text-foreground tabular-nums">
                                            {numberFormatter.format(
                                                stockUnits(warehouse),
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <EmployeeStatusBadge
                                                isActive={warehouse.is_active}
                                            />
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="flex items-center justify-end gap-1">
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
                                                                visit(warehouse)
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                setEditingWarehouse(
                                                                    warehouse,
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
                                                                setDeletingWarehouse(
                                                                    warehouse,
                                                                )
                                                            }
                                                            className="cursor-pointer text-destructive focus:text-destructive"
                                                        >
                                                            <Trash2 className="size-4" />
                                                            {__('Delete')}
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <WarehouseFormModal
                open={isCreateOpen}
                onOpenChange={setIsCreateOpen}
                warehouse={null}
                organizations={organizations}
                onSuccess={resetFilters}
            />

            <WarehouseFormModal
                open={!!editingWarehouse}
                onOpenChange={(open) => {
                    if (!open) {
                        setEditingWarehouse(null);
                    }
                }}
                warehouse={editingWarehouse}
                organizations={organizations}
                onSuccess={() => setEditingWarehouse(null)}
            />

            <ConfirmDeleteDialog
                open={deletingWarehouse !== null}
                title={__('Delete Warehouse')}
                description={__(
                    'Are you sure you want to delete ":name"? This action cannot be undone.',
                    { name: deletingWarehouse?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeletingWarehouse(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

WarehouseIndex.layout = {
    breadcrumbs: [
        { title: __('Inventory'), href: stockIndex() },
        { title: __('Warehouses'), href: WarehouseController.index() },
    ],
};

import { Head, Link, router } from '@inertiajs/react';
import {
    Boxes,
    Building2,
    Eye,
    MoreHorizontal,
    Package,
    TriangleAlert,
    Warehouse as WarehouseIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Paginated } from '@/components/management-ui';
import {
    EmptyState,
    PageHeader,
    PaginationFooter,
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
import {
    formatQuantity,
    ItemThumbnail,
    StockLevelBadge,
    stockLevelOf,
} from '@/pages/inventory/items/components/item-utils';
import { stock as inventoryStockIndex } from '@/routes/inventory';
import { show as itemShow } from '@/routes/inventory-items';
import { index as warehouseIndex } from '@/routes/inventory-warehouses';
import type { Inventory, ItemCategory, Warehouse } from '@/types';

type PageProps = {
    inventories: Paginated<Inventory>;
    summary: {
        items_tracked: number;
        total_quantity: number;
        low_stock: number;
        warehouses: number;
    };
    warehouses: Pick<Warehouse, 'id' | 'name' | 'code'>[];
    categories: Pick<ItemCategory, 'id' | 'name'>[];
    perPageOptions: number[];
    filters: {
        search: string;
        warehouse: string;
        category: string;
        stock: string;
        per_page: number;
    };
};

const stockOptions: { value: 'low' | 'out'; label: string }[] = [
    { value: 'low', label: 'Item below minimum' },
    { value: 'out', label: 'Empty in warehouse' },
];

export default function StockIndex({
    inventories,
    summary,
    warehouses,
    categories,
    perPageOptions,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const warehouse = filters.warehouse || 'all';
    const category = filters.category || 'all';
    const stock = filters.stock || 'all';

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };
        const chosen = (value: string) =>
            value && value !== 'all' ? value : undefined;

        router.get(
            inventoryStockIndex(),
            {
                search: next.search || undefined,
                warehouse: chosen(next.warehouse),
                category: chosen(next.category),
                stock: chosen(next.stock),
                per_page: next.per_page,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }

    useEffect(() => {
        if (debouncedSearch !== currentSearch) {
            applyFilters({ search: debouncedSearch });
        }
        // applyFilters reads the current props; only the search drives this.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentSearch, debouncedSearch]);

    const isFiltered =
        currentSearch !== '' ||
        warehouse !== 'all' ||
        category !== 'all' ||
        stock !== 'all';

    return (
        <>
            <Head title={__('Stock Overview')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Stock Overview')}
                    description={__(
                        'How much of each item every warehouse holds, and which items need restocking.',
                    )}
                    icon={<WarehouseIcon />}
                    actions={
                        <Button
                            variant="outline"
                            asChild
                            className="cursor-pointer gap-2"
                        >
                            <Link href={warehouseIndex()}>
                                <Building2 className="size-4" />
                                {__('Warehouses')}
                            </Link>
                        </Button>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Items Tracked')}
                        icon={<Package className="size-5" />}
                        value={summary.items_tracked}
                    />
                    <Stat
                        label={__('Total Quantity')}
                        icon={<Boxes className="size-5" />}
                        value={formatQuantity(summary.total_quantity)}
                        hint={__('All units, all warehouses')}
                    />
                    <Stat
                        label={__('Low Stock')}
                        icon={<TriangleAlert className="size-5" />}
                        value={summary.low_stock}
                        hint={__('Items below their minimum')}
                    />
                    <Stat
                        label={__('Warehouses')}
                        icon={<WarehouseIcon className="size-5" />}
                        value={summary.warehouses}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search item name or code...')}
                            />
                            <div className="flex flex-wrap items-center gap-2">
                                <Select
                                    value={warehouse}
                                    onValueChange={(value) =>
                                        applyFilters({ warehouse: value })
                                    }
                                >
                                    <SelectTrigger
                                        className="w-44 bg-background"
                                        aria-label={__('Warehouse')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Warehouses')}
                                        </SelectItem>
                                        {warehouses.map((option) => (
                                            <SelectItem
                                                key={option.id}
                                                value={String(option.id)}
                                            >
                                                {option.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select
                                    value={category}
                                    onValueChange={(value) =>
                                        applyFilters({ category: value })
                                    }
                                >
                                    <SelectTrigger
                                        className="w-44 bg-background"
                                        aria-label={__('Category')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Categories')}
                                        </SelectItem>
                                        {categories.map((option) => (
                                            <SelectItem
                                                key={option.id}
                                                value={String(option.id)}
                                            >
                                                {option.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select
                                    value={stock}
                                    onValueChange={(value) =>
                                        applyFilters({ stock: value })
                                    }
                                >
                                    <SelectTrigger
                                        className="w-44 bg-background"
                                        aria-label={__('Stock')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Stock Levels')}
                                        </SelectItem>
                                        {stockOptions.map((option) => (
                                            <SelectItem
                                                key={option.value}
                                                value={option.value}
                                            >
                                                {__(option.label)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={inventories}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[900px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Item')}</th>
                                <th className="px-6 py-3">{__('Category')}</th>
                                <th className="px-6 py-3">{__('Warehouse')}</th>
                                <th className="px-6 py-3 text-right">
                                    {__('Quantity')}
                                </th>
                                <th className="px-6 py-3 text-right">
                                    {__('All Warehouses')}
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
                            {inventories.data.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={
                                                <WarehouseIcon className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No stock matches the filters',
                                                      )
                                                    : __(
                                                          'No stock recorded yet.',
                                                      )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                inventories.data.map((inventory) => {
                                    const item = inventory.item;
                                    const total = inventory.item_total ?? 0;

                                    return (
                                        <tr
                                            key={inventory.id}
                                            onClick={() =>
                                                router.visit(
                                                    itemShow.url(
                                                        inventory.item_id,
                                                    ),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="px-6 py-3">
                                                <div className="flex items-center gap-3">
                                                    <ItemThumbnail
                                                        pictureUrl={
                                                            item?.picture_url
                                                        }
                                                        name={item?.name ?? ''}
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="truncate font-medium text-foreground">
                                                            {item?.name ??
                                                                __('Unknown')}
                                                        </p>
                                                        <p className="font-mono text-xs text-muted-foreground">
                                                            {item?.code}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-3 text-muted-foreground">
                                                {item?.item_category?.name ??
                                                    '—'}
                                            </td>
                                            <td className="px-6 py-3 text-foreground">
                                                {inventory.warehouse?.name ??
                                                    '—'}
                                            </td>
                                            <td className="px-6 py-3 text-right font-medium whitespace-nowrap text-foreground tabular-nums">
                                                {formatQuantity(
                                                    inventory.quantity,
                                                    item?.unit,
                                                )}
                                            </td>
                                            <td className="px-6 py-3 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                                {formatQuantity(
                                                    total,
                                                    item?.unit,
                                                )}
                                            </td>
                                            <td className="px-6 py-3">
                                                <StockLevelBadge
                                                    level={stockLevelOf(
                                                        total,
                                                        item?.minimal_quantity ??
                                                            0,
                                                    )}
                                                />
                                            </td>
                                            <td
                                                className="px-6 py-3"
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
                                            >
                                                <div className="flex items-center justify-end">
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
                                                                    router.visit(
                                                                        itemShow.url(
                                                                            inventory.item_id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__(
                                                                    'View Item',
                                                                )}
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>
        </>
    );
}

StockIndex.layout = {
    breadcrumbs: [
        { title: __('Inventory'), href: '#' },
        { title: __('Stock Overview'), href: inventoryStockIndex() },
    ],
};

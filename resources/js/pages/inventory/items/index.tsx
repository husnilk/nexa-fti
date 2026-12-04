import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Eye,
    MoreHorizontal,
    Package,
    PackageX,
    Pencil,
    Plus,
    Tags,
    Trash2,
    TriangleAlert,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import ItemController from '@/actions/App/Http/Controllers/Inventory/ItemController';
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
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as categoryIndex } from '@/routes/inventory-categories';
import {
    index as itemsIndex,
    show as itemShow,
} from '@/routes/inventory-items';
import type { Auth, ItemCategory, ItemListEntry } from '@/types';
import { ItemFormModal } from './components/item-form-modal';
import {
    formatQuantity,
    ItemThumbnail,
    StockLevelBadge,
    stockFilters,
    stockLevelOf,
} from './components/item-utils';

type PageProps = {
    auth: Auth;
    items: Paginated<ItemListEntry>;
    summary: {
        total: number;
        categories: number;
        low_stock: number;
        out_of_stock: number;
    };
    categories: Pick<ItemCategory, 'id' | 'name'>[];
    perPageOptions: number[];
    filters: {
        search: string;
        category: string;
        stock: string;
        per_page: number;
    };
};

export default function ItemIndex({
    items,
    summary,
    categories,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'inventory.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const category = filters.category || 'all';
    const stock = filters.stock || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<ItemListEntry | null>(null);
    const [deleting, setDeleting] = useState<ItemListEntry | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            itemsIndex(),
            {
                search: next.search || undefined,
                category:
                    next.category && next.category !== 'all'
                        ? next.category
                        : undefined,
                stock:
                    next.stock && next.stock !== 'all' ? next.stock : undefined,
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

    function openForm(item: ItemListEntry | null): void {
        setEditing(item);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(ItemController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered =
        currentSearch !== '' || category !== 'all' || stock !== 'all';

    return (
        <>
            <Head title={__('Items')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Items')}
                    description={__(
                        'Consumable items kept in stock, their units, variants and restock levels.',
                    )}
                    icon={<Package />}
                    actions={
                        mayManage && (
                            <>
                                <Button
                                    variant="outline"
                                    asChild
                                    className="cursor-pointer gap-2"
                                >
                                    <Link href={categoryIndex()}>
                                        <Tags className="size-4" />
                                        {__('Categories')}
                                    </Link>
                                </Button>
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Item')}
                                </Button>
                            </>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Items')}
                        icon={<Package className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Categories')}
                        icon={<Tags className="size-5" />}
                        value={summary.categories}
                    />
                    <Stat
                        label={__('Low Stock')}
                        icon={<TriangleAlert className="size-5" />}
                        value={summary.low_stock}
                        hint={__('Below their minimum')}
                    />
                    <Stat
                        label={__('Out of Stock')}
                        icon={<PackageX className="size-5" />}
                        value={summary.out_of_stock}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search name, code or description...',
                                )}
                            />
                            <div className="flex flex-wrap items-center gap-2">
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
                                        className="w-40 bg-background"
                                        aria-label={__('Stock')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Stock Levels')}
                                        </SelectItem>
                                        {stockFilters.map((option) => (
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
                            page={items}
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
                                <th className="px-6 py-3 text-right">
                                    {__('In Stock')}
                                </th>
                                <th className="px-6 py-3 text-right">
                                    {__('Minimum')}
                                </th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Variants')}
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
                            {items.data.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={
                                                <Package className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No items match the filters',
                                                      )
                                                    : __('No items found.')
                                            }
                                            action={
                                                mayManage &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Item')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                items.data.map((item) => (
                                    <tr
                                        key={item.id}
                                        onClick={() =>
                                            router.visit(itemShow.url(item.id))
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-3">
                                            <div className="flex items-center gap-3">
                                                <ItemThumbnail
                                                    pictureUrl={
                                                        item.picture_url
                                                    }
                                                    name={item.name}
                                                />
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {item.name}
                                                    </p>
                                                    <p className="font-mono text-xs text-muted-foreground">
                                                        {item.code}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-3 text-muted-foreground">
                                            {item.item_category?.name ?? '—'}
                                        </td>
                                        <td className="px-6 py-3 text-right whitespace-nowrap text-foreground tabular-nums">
                                            {formatQuantity(
                                                item.stock_total,
                                                item.unit,
                                            )}
                                        </td>
                                        <td className="px-6 py-3 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatQuantity(
                                                item.minimal_quantity,
                                                item.unit,
                                            )}
                                        </td>
                                        <td className="px-6 py-3 text-right font-mono text-foreground tabular-nums">
                                            {item.variants_count}
                                        </td>
                                        <td className="px-6 py-3">
                                            <StockLevelBadge
                                                level={stockLevelOf(
                                                    item.stock_total,
                                                    item.minimal_quantity,
                                                )}
                                            />
                                        </td>
                                        <td
                                            className="px-6 py-3"
                                            onClick={(e) => e.stopPropagation()}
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
                                                                        item.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        {mayManage && (
                                                            <>
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        openForm(
                                                                            item,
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
                                                                            item,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer text-destructive focus:text-destructive"
                                                                >
                                                                    <Trash2 className="size-4" />
                                                                    {__(
                                                                        'Delete',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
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

            <ItemFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                item={editing}
                categories={categories}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Item')}
                description={__(
                    'Delete the item ":name" with its variants and picture? Items that still have stock or transaction records cannot be deleted.',
                    { name: deleting?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

ItemIndex.layout = {
    breadcrumbs: [
        { title: __('Inventory'), href: '#' },
        { title: __('Items'), href: itemsIndex() },
    ],
};

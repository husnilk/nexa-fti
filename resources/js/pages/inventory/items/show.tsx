import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ClipboardList,
    FileText,
    Layers,
    Package,
    Pencil,
    ShoppingCart,
    Tag,
    Trash2,
    Warehouse as WarehouseIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import ItemController from '@/actions/App/Http/Controllers/Inventory/ItemController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as itemsIndex } from '@/routes/inventory-items';
import { show as procurementShow } from '@/routes/inventory-procurements';
import { show as requestShow } from '@/routes/inventory-requests';
import type {
    Auth,
    Inventory,
    Item,
    ItemCategory,
    ItemProcurementLine,
    ItemRequestLine,
} from '@/types';
import { ItemFormModal } from './components/item-form-modal';
import {
    formatQuantity,
    ItemThumbnail,
    StockLevelBadge,
    stockLevelOf,
} from './components/item-utils';

type PageProps = {
    auth: Auth;
    item: Item & { inventories: Inventory[] };
    stockTotal: number;
    procurementLines: ItemProcurementLine[];
    requestLines: ItemRequestLine[];
    categories: Pick<ItemCategory, 'id' | 'name'>[];
};

/** A workflow status ("in_progress") as a plain outlined badge. */
function StatusBadge({ status }: { status: string }) {
    const label = status.replace(/_/g, ' ');

    return (
        <Badge variant="outline" className="font-normal capitalize">
            {__(label.charAt(0).toUpperCase() + label.slice(1))}
        </Badge>
    );
}

/** A linked row in the recent procurement and request lists. */
function LineRow({
    href,
    title,
    meta,
    quantity,
    status,
}: {
    href: string;
    title: ReactNode;
    meta: ReactNode;
    quantity: string;
    status?: string;
}) {
    return (
        <li>
            <Link
                href={href}
                className="flex items-center gap-4 px-6 py-3 transition-colors hover:bg-muted/50"
            >
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                        {title}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                        {meta}
                    </p>
                </div>
                <span className="text-sm whitespace-nowrap text-foreground tabular-nums">
                    {quantity}
                </span>
                {status && <StatusBadge status={status} />}
            </Link>
        </li>
    );
}

export default function ItemShow({
    item,
    stockTotal,
    procurementLines,
    requestLines,
    categories,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'inventory.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const variants = item.variants ?? [];
    const inventories = item.inventories ?? [];
    const level = stockLevelOf(stockTotal, item.minimal_quantity);

    function destroyItem(): void {
        router.delete(ItemController.destroy.url(item.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <>
            <Head title={__('Item Detail: :name', { name: item.name })} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={itemsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Items')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <ItemThumbnail
                        pictureUrl={item.picture_url}
                        name={item.name}
                        className="size-16 rounded-full"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {item.name}
                            </h1>
                            <StockLevelBadge level={level} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="font-mono">{item.code}</span>
                            {item.item_category && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Tag className="size-3.5" />
                                    {item.item_category.name}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1.5">
                                <Package className="size-3.5" />
                                {__('Counted in :unit', { unit: item.unit })}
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
                            title={__('Stock')}
                            icon={<Package className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3">
                                <Metric
                                    label={__('In Stock')}
                                    value={formatQuantity(
                                        stockTotal,
                                        item.unit,
                                    )}
                                />
                                <Metric
                                    label={__('Minimum Stock')}
                                    value={formatQuantity(
                                        item.minimal_quantity,
                                        item.unit,
                                    )}
                                />
                                <Metric
                                    label={__('Warehouses')}
                                    value={inventories.length}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Stock per Warehouse')}
                            icon={<WarehouseIcon className="size-4" />}
                            flush
                        >
                            {inventories.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__('No warehouse holds this item yet.')}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {inventories.map((inventory) => (
                                        <li
                                            key={inventory.id}
                                            className="flex items-center gap-4 px-6 py-3"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {inventory.warehouse
                                                        ?.name ?? __('Unknown')}
                                                </p>
                                                {inventory.warehouse?.code && (
                                                    <p className="font-mono text-xs text-muted-foreground">
                                                        {
                                                            inventory.warehouse
                                                                .code
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <span className="text-sm whitespace-nowrap text-foreground tabular-nums">
                                                {formatQuantity(
                                                    inventory.quantity,
                                                    item.unit,
                                                )}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Description')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {item.description ||
                                    __('No description provided.')}
                            </p>
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Variants (:count)', {
                                count: variants.length,
                            })}
                            icon={<Layers className="size-4" />}
                        >
                            {variants.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    {__('This item has no variants.')}
                                </p>
                            ) : (
                                <div className="flex flex-wrap gap-1.5">
                                    {variants.map((variant) => (
                                        <Badge
                                            key={variant.id}
                                            variant="secondary"
                                            className="font-normal"
                                        >
                                            {variant.name}
                                        </Badge>
                                    ))}
                                </div>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Recent Procurements')}
                            icon={<ShoppingCart className="size-4" />}
                            flush
                        >
                            {procurementLines.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__('Not procured yet.')}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {procurementLines.map((line) => (
                                        <LineRow
                                            key={line.id}
                                            href={procurementShow.url(
                                                line.inventory_procurement_id,
                                            )}
                                            title={
                                                line.inventory_procurement
                                                    ?.title ?? '—'
                                            }
                                            meta={`${line.inventory_procurement?.request_number ?? ''} · ${formatAttendanceDate(line.created_at)}`}
                                            quantity={formatQuantity(
                                                line.quantity,
                                                item.unit,
                                            )}
                                            status={
                                                line.inventory_procurement
                                                    ?.status
                                            }
                                        />
                                    ))}
                                </ul>
                            )}
                        </SectionCard>

                        <SectionCard
                            title={__('Recent Requests')}
                            icon={<ClipboardList className="size-4" />}
                            flush
                        >
                            {requestLines.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__('Not requested yet.')}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {requestLines.map((line) => (
                                        <LineRow
                                            key={line.id}
                                            href={requestShow.url(
                                                line.inventory_request_id,
                                            )}
                                            title={
                                                line.inventory_request?.employee
                                                    ?.name ?? __('Unknown')
                                            }
                                            meta={`${line.inventory_request?.request_number ?? ''} · ${formatAttendanceDate(line.inventory_request?.request_date ?? line.created_at)}`}
                                            quantity={formatQuantity(
                                                line.quantity,
                                                item.unit,
                                            )}
                                            status={
                                                line.inventory_request?.status
                                            }
                                        />
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <ItemFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                item={item}
                categories={categories}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Item')}
                description={__(
                    'Delete the item ":name" with its variants and picture? Items that still have stock or transaction records cannot be deleted.',
                    { name: item.name },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyItem}
            />
        </>
    );
}

ItemShow.layout = {
    breadcrumbs: [
        { title: __('Inventory'), href: '#' },
        { title: __('Items'), href: itemsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

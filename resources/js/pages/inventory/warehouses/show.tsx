import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownLeft,
    ArrowLeft,
    ArrowUpRight,
    Boxes,
    Building2,
    Hash,
    History,
    Pencil,
    SlidersHorizontal,
    Trash2,
    Warehouse as WarehouseIcon,
} from 'lucide-react';
import { useState } from 'react';
import WarehouseController from '@/actions/App/Http/Controllers/Inventory/WarehouseController';
import {
    EmptyState,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
} from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { DetailCard, DetailItem } from '@/pages/employees/components/detail-ui';
import { EmployeeStatusBadge } from '@/pages/employees/components/employee-status-badge';
import { formatDate } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { WarehouseFormModal } from '@/pages/inventory/warehouses/components/warehouse-form-modal';
import { stock as stockIndex } from '@/routes/inventory';
import { show as itemShow } from '@/routes/inventory-items';
import type {
    WarehouseListEntry,
    WarehouseStockLine,
    WarehouseTransaction,
} from '@/types';

type PageProps = {
    warehouse: WarehouseListEntry;
    stock: WarehouseStockLine[];
    transactions: WarehouseTransaction[];
    organizations: { id: string; name: string }[];
};

const tabs = ['overview', 'stock', 'transactions'] as const;

type Tab = (typeof tabs)[number];

const numberFormatter = new Intl.NumberFormat();

const transactionTypes: Record<
    WarehouseTransaction['type'],
    { label: string; icon: typeof ArrowDownLeft; className: string }
> = {
    in: {
        label: __('Stock In'),
        icon: ArrowDownLeft,
        className: 'text-emerald-600 dark:text-emerald-400',
    },
    out: {
        label: __('Stock Out'),
        icon: ArrowUpRight,
        className: 'text-rose-600 dark:text-rose-400',
    },
    adjustment: {
        label: __('Adjustment'),
        icon: SlidersHorizontal,
        className: 'text-amber-600 dark:text-amber-400',
    },
};

function initialTab(): Tab {
    if (typeof window === 'undefined') {
        return 'overview';
    }

    const hash = window.location.hash.replace('#', '') as Tab;

    return tabs.includes(hash) ? hash : 'overview';
}

function isLowStock(line: WarehouseStockLine): boolean {
    return !!line.item && line.quantity <= line.item.minimal_quantity;
}

export default function WarehouseShow({
    warehouse,
    stock,
    transactions,
    organizations,
}: PageProps) {
    const [activeTab, setActiveTab] = useState<Tab>(initialTab);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const totalUnits = Number(warehouse.inventories_sum_quantity ?? 0);
    const lowStockCount = stock.filter(isLowStock).length;

    const tabLabels: Record<Tab, { label: string; count?: number }> = {
        overview: { label: __('Overview') },
        stock: { label: __('Stock'), count: stock.length },
        transactions: {
            label: __('Recent Transactions'),
            count: transactions.length,
        },
    };

    function selectTab(tab: Tab): void {
        setActiveTab(tab);
        window.history.replaceState(window.history.state, '', `#${tab}`);
    }

    function confirmDelete(): void {
        router.delete(WarehouseController.destroy.url(warehouse.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
        });
    }

    return (
        <>
            <Head title={warehouse.name} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={WarehouseController.index()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Warehouses')}
                </Link>

                {/* Profile header */}
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <WarehouseIcon className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {warehouse.name}
                            </h1>
                            <EmployeeStatusBadge
                                isActive={warehouse.is_active}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <Hash className="size-3.5" />
                                <span className="font-mono">
                                    {warehouse.code}
                                </span>
                            </span>
                            {warehouse.organization && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Building2 className="size-3.5" />
                                    {warehouse.organization.name}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setIsEditOpen(true)}
                            className="cursor-pointer gap-2"
                        >
                            <Pencil className="size-4" />
                            {__('Edit')}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => setIsDeleteOpen(true)}
                            className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                        >
                            <Trash2 className="size-4" />
                            {__('Delete')}
                        </Button>
                    </div>
                </div>

                {/* Tabs */}
                <div className="border-b">
                    <nav
                        role="tablist"
                        aria-label={__('Warehouse sections')}
                        className="-mb-px flex gap-6 overflow-x-auto"
                    >
                        {tabs.map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                role="tab"
                                aria-selected={activeTab === tab}
                                onClick={() => selectTab(tab)}
                                className={cn(
                                    'inline-flex shrink-0 items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
                                    activeTab === tab
                                        ? 'border-foreground text-foreground'
                                        : 'border-transparent text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {tabLabels[tab].label}
                                {tabLabels[tab].count !== undefined && (
                                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs text-muted-foreground tabular-nums">
                                        {tabLabels[tab].count}
                                    </span>
                                )}
                            </button>
                        ))}
                    </nav>
                </div>

                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        <StatGroup columns={3}>
                            <Stat
                                label={__('Items Stocked')}
                                icon={<Boxes className="size-5" />}
                                value={numberFormatter.format(
                                    warehouse.inventories_count,
                                )}
                            />
                            <Stat
                                label={__('Units in Stock')}
                                icon={<WarehouseIcon className="size-5" />}
                                value={numberFormatter.format(totalUnits)}
                            />
                            <Stat
                                label={__('Low Stock Items')}
                                icon={<AlertTriangle className="size-5" />}
                                value={lowStockCount}
                            />
                        </StatGroup>
                        <div className="grid gap-6 lg:grid-cols-2">
                            <DetailCard title={__('Warehouse Information')}>
                                <DetailItem label={__('Name')}>
                                    {warehouse.name}
                                </DetailItem>
                                <DetailItem label={__('Code')} mono>
                                    {warehouse.code}
                                </DetailItem>
                                <DetailItem label={__('Organization Unit')}>
                                    {warehouse.organization?.name}
                                </DetailItem>
                                <DetailItem label={__('Status')}>
                                    <EmployeeStatusBadge
                                        isActive={warehouse.is_active}
                                    />
                                </DetailItem>
                                <DetailItem
                                    label={__('Description')}
                                    className="sm:col-span-2"
                                >
                                    {warehouse.description}
                                </DetailItem>
                            </DetailCard>
                        </div>
                    </div>
                )}

                {activeTab === 'stock' && (
                    <TableCard>
                        <table className="w-full min-w-[720px] border-collapse text-left">
                            <thead>
                                <tr className={tableHeadRowClass}>
                                    <th className="px-6 py-3">{__('Item')}</th>
                                    <th className="px-6 py-3">{__('Code')}</th>
                                    <th className="px-6 py-3 text-right">
                                        {__('Quantity')}
                                    </th>
                                    <th className="px-6 py-3 text-right">
                                        {__('Minimum')}
                                    </th>
                                    <th className="px-6 py-3">
                                        {__('Last Updated')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y text-sm">
                                {stock.length === 0 ? (
                                    <tr>
                                        <td colSpan={5}>
                                            <EmptyState
                                                icon={
                                                    <Boxes className="size-6" />
                                                }
                                                title={__(
                                                    'This warehouse holds no stock yet.',
                                                )}
                                            />
                                        </td>
                                    </tr>
                                ) : (
                                    stock.map((line) => (
                                        <tr key={line.id}>
                                            <td className="px-6 py-4">
                                                {line.item ? (
                                                    <Link
                                                        href={itemShow(
                                                            line.item.id,
                                                        )}
                                                        className="font-medium text-foreground hover:underline"
                                                    >
                                                        {line.item.name}
                                                    </Link>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>
                                            <td className="px-6 py-4 font-mono text-xs text-muted-foreground">
                                                {line.item?.code}
                                            </td>
                                            <td className="px-6 py-4 text-right tabular-nums">
                                                <span className="inline-flex items-center justify-end gap-2">
                                                    {isLowStock(line) && (
                                                        <Badge
                                                            variant="outline"
                                                            className="border-amber-200 bg-amber-50 text-xs text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400"
                                                        >
                                                            {__('Low')}
                                                        </Badge>
                                                    )}
                                                    <span className="font-medium text-foreground">
                                                        {numberFormatter.format(
                                                            line.quantity,
                                                        )}
                                                    </span>
                                                    <span className="text-muted-foreground">
                                                        {line.item?.unit}
                                                    </span>
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right text-muted-foreground tabular-nums">
                                                {numberFormatter.format(
                                                    line.item
                                                        ?.minimal_quantity ?? 0,
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                                {formatDate(line.updated_at)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </TableCard>
                )}

                {activeTab === 'transactions' && (
                    <TableCard>
                        <table className="w-full min-w-[820px] border-collapse text-left">
                            <thead>
                                <tr className={tableHeadRowClass}>
                                    <th className="px-6 py-3">{__('Date')}</th>
                                    <th className="px-6 py-3">{__('Type')}</th>
                                    <th className="px-6 py-3">{__('Item')}</th>
                                    <th className="px-6 py-3 text-right">
                                        {__('Quantity')}
                                    </th>
                                    <th className="px-6 py-3 text-right">
                                        {__('Balance')}
                                    </th>
                                    <th className="px-6 py-3">
                                        {__('Reference')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y text-sm">
                                {transactions.length === 0 ? (
                                    <tr>
                                        <td colSpan={6}>
                                            <EmptyState
                                                icon={
                                                    <History className="size-6" />
                                                }
                                                title={__(
                                                    'No stock movements recorded yet.',
                                                )}
                                            />
                                        </td>
                                    </tr>
                                ) : (
                                    transactions.map((transaction) => {
                                        const type =
                                            transactionTypes[transaction.type];
                                        const TypeIcon = type.icon;

                                        return (
                                            <tr key={transaction.id}>
                                                <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                                    {formatDate(
                                                        transaction.transaction_date,
                                                    )}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span
                                                        className={cn(
                                                            'inline-flex items-center gap-1.5 font-medium',
                                                            type.className,
                                                        )}
                                                    >
                                                        <TypeIcon className="size-4" />
                                                        {type.label}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 font-medium text-foreground">
                                                    {transaction.item?.name ??
                                                        '—'}
                                                </td>
                                                <td className="px-6 py-4 text-right tabular-nums">
                                                    {numberFormatter.format(
                                                        transaction.quantity,
                                                    )}{' '}
                                                    <span className="text-muted-foreground">
                                                        {transaction.item?.unit}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right text-muted-foreground tabular-nums">
                                                    {numberFormatter.format(
                                                        transaction.balance_after,
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-muted-foreground">
                                                    {transaction.reference ??
                                                        '—'}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </TableCard>
                )}
            </div>

            <WarehouseFormModal
                open={isEditOpen}
                onOpenChange={setIsEditOpen}
                warehouse={warehouse}
                organizations={organizations}
            />

            <ConfirmDeleteDialog
                open={isDeleteOpen}
                title={__('Delete Warehouse')}
                description={__(
                    'Are you sure you want to delete ":name"? This action cannot be undone.',
                    { name: warehouse.name },
                )}
                processing={isDeleting}
                onCancel={() => setIsDeleteOpen(false)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

WarehouseShow.layout = {
    breadcrumbs: [
        { title: __('Inventory'), href: stockIndex() },
        { title: __('Warehouses'), href: WarehouseController.index() },
        { title: __('Detail'), href: '' },
    ],
};

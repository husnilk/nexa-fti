import { Link } from '@inertiajs/react';
import {
    Hammer,
    PackageMinus,
    TriangleAlert,
    Undo2,
    Wrench,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { SectionCard } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { index as equipmentMaintenanceRequestsIndex } from '@/routes/equipment-maintenance-requests';
import { index as equipmentUsagesIndex } from '@/routes/equipment-usages';
import { index as inventoryItemsIndex } from '@/routes/inventory-items';
import { index as roomMaintenanceRequestsIndex } from '@/routes/room-maintenance-requests';
import type { DashboardOperations } from '@/types/dashboard';
import type { RouteDefinition } from '@/wayfinder';
import { daysUntil, ListLink } from './dashboard-utils';

/**
 * Items below their minimum stock, equipment loans past their return date and
 * maintenance still in progress.
 */
export function OperationsCard({
    operations,
    today,
}: {
    operations: DashboardOperations;
    today: string;
}) {
    const { lowStock, overdueLoans, maintenanceInProgress } = operations;

    return (
        <SectionCard
            title={__('Operations Alerts')}
            icon={<TriangleAlert className="size-4" />}
            flush
        >
            <div className="divide-y">
                {lowStock && (
                    <AlertGroup
                        icon={<PackageMinus className="size-3.5" />}
                        title={__('Low Stock')}
                        total={lowStock.total}
                        href={inventoryItemsIndex()}
                        empty={__('All items are above their minimum stock.')}
                    >
                        {lowStock.items.map((item) => (
                            <li
                                key={item.id}
                                className="flex items-baseline justify-between gap-3 px-6 py-2.5 text-sm"
                            >
                                <span className="truncate text-foreground">
                                    {item.name}
                                </span>
                                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                    <span className="font-semibold text-destructive">
                                        {item.quantity}
                                    </span>
                                    {' / '}
                                    {__('min :count', {
                                        count: item.minimal_quantity,
                                    })}
                                    {item.unit && ` ${item.unit}`}
                                </span>
                            </li>
                        ))}
                    </AlertGroup>
                )}

                {overdueLoans && (
                    <AlertGroup
                        icon={<Undo2 className="size-3.5" />}
                        title={__('Overdue Equipment Loans')}
                        total={overdueLoans.total}
                        href={equipmentUsagesIndex()}
                        empty={__('No equipment loans are overdue.')}
                    >
                        {overdueLoans.items.map((loan) => (
                            <li
                                key={loan.id}
                                className="flex items-baseline justify-between gap-3 px-6 py-2.5 text-sm"
                            >
                                <span className="min-w-0 truncate">
                                    <span className="font-mono text-xs text-foreground">
                                        {loan.equipment ?? '—'}
                                    </span>
                                    {loan.borrower && (
                                        <span className="text-muted-foreground">
                                            {' · '}
                                            {loan.borrower}
                                        </span>
                                    )}
                                </span>
                                <span className="shrink-0 text-xs font-medium text-destructive tabular-nums">
                                    {__(':count days late', {
                                        count: -daysUntil(
                                            loan.planned_return_date,
                                            today,
                                        ),
                                    })}
                                </span>
                            </li>
                        ))}
                    </AlertGroup>
                )}

                {maintenanceInProgress && (
                    <div className="space-y-1 py-2">
                        {maintenanceInProgress.rooms !== null && (
                            <ListLink href={roomMaintenanceRequestsIndex()}>
                                <MaintenanceRow
                                    icon={<Hammer className="size-4" />}
                                    label={__('Room maintenance in progress')}
                                    count={maintenanceInProgress.rooms}
                                />
                            </ListLink>
                        )}
                        {maintenanceInProgress.equipment !== null && (
                            <ListLink
                                href={equipmentMaintenanceRequestsIndex()}
                            >
                                <MaintenanceRow
                                    icon={<Wrench className="size-4" />}
                                    label={__(
                                        'Equipment maintenance in progress',
                                    )}
                                    count={maintenanceInProgress.equipment}
                                />
                            </ListLink>
                        )}
                    </div>
                )}
            </div>
        </SectionCard>
    );
}

function AlertGroup({
    icon,
    title,
    total,
    href,
    empty,
    children,
}: {
    icon: ReactNode;
    title: string;
    total: number;
    href: RouteDefinition<'get'>;
    empty: string;
    children: ReactNode;
}) {
    return (
        <div>
            <div className="flex items-center justify-between gap-3 bg-muted/30 px-6 py-2">
                <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {icon}
                    {title}
                    {total > 0 && (
                        <span className="rounded-sm bg-destructive/10 px-1.5 text-destructive tabular-nums">
                            {total}
                        </span>
                    )}
                </p>
                {total > 0 && (
                    <Link
                        href={href}
                        className="text-xs font-medium text-primary hover:underline"
                    >
                        {__('View all')}
                    </Link>
                )}
            </div>
            {total === 0 ? (
                <p className="px-6 py-3 text-sm text-muted-foreground">
                    {empty}
                </p>
            ) : (
                <ul className="divide-y">{children}</ul>
            )}
        </div>
    );
}

function MaintenanceRow({
    icon,
    label,
    count,
}: {
    icon: ReactNode;
    label: string;
    count: number;
}) {
    return (
        <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
                {icon}
                {label}
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
                {count}
            </span>
        </div>
    );
}

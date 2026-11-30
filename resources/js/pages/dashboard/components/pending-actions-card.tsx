import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    Boxes,
    CalendarClock,
    CircleCheck,
    DoorOpen,
    Hammer,
    Inbox,
    Laptop,
    Timer,
    Wrench,
} from 'lucide-react';
import { SectionCard } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { index as equipmentMaintenanceRequestsIndex } from '@/routes/equipment-maintenance-requests';
import { index as equipmentUsagesIndex } from '@/routes/equipment-usages';
import { index as inventoryRequestsIndex } from '@/routes/inventory-requests';
import { index as leaveApprovalsIndex } from '@/routes/leave-approvals';
import { index as overtimeApprovalsIndex } from '@/routes/overtime-approvals';
import { index as roomMaintenanceRequestsIndex } from '@/routes/room-maintenance-requests';
import { index as roomUsagesIndex } from '@/routes/room-usages';
import type {
    DashboardActionKey,
    DashboardPendingAction,
} from '@/types/dashboard';
import type { RouteDefinition } from '@/wayfinder';

const queues: Record<
    DashboardActionKey,
    { label: string; icon: LucideIcon; href: () => RouteDefinition<'get'> }
> = {
    leave: {
        label: 'Leave Approvals',
        icon: CalendarClock,
        href: leaveApprovalsIndex,
    },
    overtime: {
        label: 'Overtime Approvals',
        icon: Timer,
        href: overtimeApprovalsIndex,
    },
    'room-bookings': {
        label: 'Room Bookings',
        icon: DoorOpen,
        href: roomUsagesIndex,
    },
    'inventory-requests': {
        label: 'Inventory Requests',
        icon: Boxes,
        href: inventoryRequestsIndex,
    },
    'equipment-loans': {
        label: 'Equipment Loans',
        icon: Laptop,
        href: equipmentUsagesIndex,
    },
    'room-maintenance': {
        label: 'Room Maintenance',
        icon: Hammer,
        href: roomMaintenanceRequestsIndex,
    },
    'equipment-maintenance': {
        label: 'Equipment Maintenance',
        icon: Wrench,
        href: equipmentMaintenanceRequestsIndex,
    },
};

/**
 * One tile per queue the user decides on, showing how many requests wait in it.
 */
export function PendingActionsCard({
    actions,
}: {
    actions: DashboardPendingAction[];
}) {
    const total = actions.reduce((sum, action) => sum + action.count, 0);

    return (
        <SectionCard
            title={__('Needs Your Action')}
            icon={<Inbox className="size-4" />}
            action={
                total === 0 ? (
                    <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <CircleCheck className="size-4 text-primary" />
                        {__('All caught up')}
                    </span>
                ) : (
                    <span className="rounded-sm bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary tabular-nums">
                        {__(':count waiting', { count: total })}
                    </span>
                )
            }
        >
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {actions.map((action) => {
                    const queue = queues[action.key];
                    const isWaiting = action.count > 0;

                    return (
                        <Link
                            key={action.key}
                            href={queue.href()}
                            className={cn(
                                'group flex items-center gap-3 rounded-md border px-4 py-3 transition-colors hover:bg-muted/50',
                                isWaiting && 'border-primary/30 bg-primary/5',
                            )}
                        >
                            <span
                                className={cn(
                                    'flex size-9 shrink-0 items-center justify-center rounded-md',
                                    isWaiting
                                        ? 'bg-primary/10 text-primary'
                                        : 'bg-muted text-muted-foreground',
                                )}
                            >
                                <queue.icon className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="truncate text-sm text-muted-foreground group-hover:text-foreground">
                                    {__(queue.label)}
                                </p>
                                <p
                                    className={cn(
                                        'text-xl font-semibold tabular-nums',
                                        isWaiting
                                            ? 'text-foreground'
                                            : 'text-muted-foreground',
                                    )}
                                >
                                    {action.count}
                                </p>
                            </div>
                        </Link>
                    );
                })}
            </div>
        </SectionCard>
    );
}

import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type {
    AcquisitionType,
    AssetCondition,
    ManagedRoom,
    RoomStatus,
} from '@/types';

export const roomStatusLabels: Record<RoomStatus, string> = {
    available: 'Available',
    in_use: 'In Use',
    maintenance: 'Maintenance',
    retired: 'Retired',
};

export const conditionLabels: Record<AssetCondition, string> = {
    good: 'Good',
    minor_damage: 'Minor Damage',
    major_damage: 'Major Damage',
};

export const acquisitionLabels: Record<AcquisitionType, string> = {
    procurement: 'Procurement',
    grant: 'Grant',
};

const statusStyles: Record<RoomStatus, { badge: string; dot: string }> = {
    available: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    in_use: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    maintenance: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    retired: {
        badge: 'text-muted-foreground',
        dot: 'bg-muted-foreground/50',
    },
};

/** A room's asset status in the outlined, dotted badge the employee pages use. */
export function RoomStatusBadge({ status }: { status?: RoomStatus }) {
    if (!status) {
        return <span className="text-muted-foreground">—</span>;
    }

    const style = statusStyles[status];

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {__(roomStatusLabels[status])}
        </Badge>
    );
}

/** Why a room cannot be deleted, or null when it can. */
export function roomDeleteBlockedReason(room: ManagedRoom): string | null {
    if (
        (room.room_usages_count ?? 0) > 0 ||
        (room.room_maintenance_requests_count ?? 0) > 0
    ) {
        return __('Has bookings or maintenance requests');
    }

    return null;
}

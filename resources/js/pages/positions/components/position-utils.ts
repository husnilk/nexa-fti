import { __ } from '@/lib/i18n';
import type { Position } from '@/types/position';

/** Why a position cannot be deleted, or null when it can. */
export function positionDeleteBlockedReason(position: Position): string | null {
    if ((position.organization_positions_count ?? 0) > 0) {
        return __('Assigned to organizations');
    }

    if ((position.employee_position_histories_count ?? 0) > 0) {
        return __('Recorded in employee position histories');
    }

    return null;
}

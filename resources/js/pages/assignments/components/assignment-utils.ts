import {
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import type { Assignment } from '@/types/hr';

/** Whether the assignment is still open and past its due date. */
export function isOverdue(assignment: Assignment): boolean {
    return (
        assignment.due_date !== null &&
        !['completed', 'cancelled'].includes(assignment.status) &&
        dateOf(assignment.due_date) < todayString()
    );
}

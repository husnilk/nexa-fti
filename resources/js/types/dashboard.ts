import type { EmployeeActivities, EmployeeDetail } from '@/types/hr';
/** The signed-in employee's attendance, leave and own requests. */
export interface DashboardMyDay {
    attendance: {
        status: 'present' | 'absent' | 'leave' | 'overtime' | 'holiday';
        check_in: string | null;
        check_out: string | null;
    } | null;
    leaveBalances: {
        id: string;
        leave_type: string | null;
        quota: number;
        used: number;
        remaining: number;
    }[];
    pendingLeaveRequests: number;
    pendingOvertimeRequests: number;
    nextLeave: {
        leave_type: string | null;
        start_date: string;
        end_date: string;
        total_days: number;
    } | null;
}

export type DashboardActionKey =
    | 'leave'
    | 'overtime'
    | 'room-bookings'
    | 'inventory-requests'
    | 'equipment-loans'
    | 'room-maintenance'
    | 'equipment-maintenance';

/** A queue of requests waiting for the user's decision. */
export interface DashboardPendingAction {
    key: DashboardActionKey;
    count: number;
}

/** A committee task or meeting action item assigned to the user. */
export interface DashboardTask {
    id: string;
    title: string;
    /** The committee or meeting it belongs to. */
    context: string | null;
    due_date: string | null;
    status: 'open' | 'in_progress';
    /** Set on meeting action items: the meeting they are listed under. */
    meeting_id?: string;
    /** Set on committee tasks: the committee they belong to. */
    committee_id?: string;
}

export interface DashboardMyTasks {
    committeeTasks: DashboardTask[];
    actionItems: DashboardTask[];
    canOpenCommitteeTasks: boolean;
    canOpenActionItems: boolean;
}

/** Headline figures; null where the user may not see the module. */
export interface DashboardGlance {
    activeEmployees: number | null;
    lecturers: number | null;
    staff: number | null;
    onLeaveToday: number | null;
    ongoingResearch: number | null;
    publicationsThisYear: number | null;
}

export interface DashboardAgendaItem {
    type: 'meeting' | 'event' | 'holiday';
    id: string | number;
    title: string;
    date: string;
    time: string | null;
    place: string | null;
}

export interface DashboardRoomBooking {
    id: string;
    room: string | null;
    start: string;
    end: string;
    purpose: string | null;
}

export interface DashboardAgenda {
    days: number;
    items: DashboardAgendaItem[];
    /** Null when the user may not see rooms. */
    roomBookings: DashboardRoomBooking[] | null;
}

export interface DashboardOperations {
    lowStock: {
        total: number;
        items: {
            id: string;
            name: string;
            unit: string | null;
            quantity: number;
            minimal_quantity: number;
        }[];
    } | null;
    overdueLoans: {
        total: number;
        items: {
            id: string;
            equipment: string | null;
            borrower: string | null;
            planned_return_date: string;
        }[];
    } | null;
    maintenanceInProgress: {
        rooms: number | null;
        equipment: number | null;
    } | null;
}

export type DashboardStatusCounts = Record<
    'proposed' | 'ongoing' | 'completed',
    number
>;

export interface DashboardAcademic {
    publicationsByYear: { year: number; count: number }[] | null;
    research: DashboardStatusCounts | null;
    communityService: DashboardStatusCounts | null;
}

/** The signed-in employee's own profile, as on their employee page. */
export interface DashboardMyProfile {
    employee: EmployeeDetail;
    activities: EmployeeActivities;
}

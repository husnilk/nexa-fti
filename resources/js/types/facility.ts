export type RoomStatus = 'available' | 'in_use' | 'maintenance' | 'retired';
export type AssetCondition = 'good' | 'minor_damage' | 'major_damage';
export type AcquisitionType = 'procurement' | 'grant';

export type BuildingRow = {
    id: string;
    name: string;
    code: string;
    description: string | null;
    rooms_count?: number;
    rooms_sum_capacity?: number | null;
    rooms?: ManagedRoom[];
};

export type RoomAsset = {
    id: string;
    name: string;
    code: string;
    acquisition_type: AcquisitionType;
    acquisition_date: string;
    acquisition_cost: string | number | null;
    condition: AssetCondition;
    status: RoomStatus;
};

export type ManagedRoom = {
    id: string;
    building_id: string;
    name: string;
    code: string;
    floor: string | null;
    capacity: number;
    is_public: boolean;
    responsible_employee_id: string | null;
    building?: { id: string; name: string; code: string };
    responsible_employee?: {
        id: string;
        name: string;
        emp_number?: string;
    } | null;
    asset?: Partial<RoomAsset> | null;
    room_usages_count?: number;
    room_maintenance_requests_count?: number;
};

export type RoomFormOptions = {
    buildings: { id: string; name: string; code: string }[];
    employees: { id: string; name: string; emp_number: string }[];
};

export type RoomUsageStatus =
    | 'requested'
    | 'approved'
    | 'rejected'
    | 'completed'
    | 'cancelled';

export type BookableRoom = {
    id: string;
    name: string;
    code: string;
    capacity: number;
    building?: { id: string; name: string } | null;
};

export type RoomBooking = {
    id: string;
    room_id: string;
    user_id: string;
    /** "YYYY-MM-DD" */
    date: string;
    /** "HH:MM" */
    start_time: string;
    /** "HH:MM" */
    end_time: string;
    purpose: string | null;
    status: RoomUsageStatus;
    approved_by_id: string | null;
    created_at: string;
    /** Whether the signed-in user may approve or reject it; set on lists. */
    can_approve?: boolean;
    room?:
        | (BookableRoom & {
              building?: { id: string; name: string } | null;
              responsible_employee_id?: string | null;
              responsible_employee?: { id: string; name: string } | null;
          })
        | null;
    user?: { id: string; name: string; email?: string } | null;
    approved_by?: { id: string; name: string } | null;
};

export type MaintenanceStatus =
    | 'reported'
    | 'accepted'
    | 'rejected'
    | 'in_progress'
    | 'resolved'
    | 'verified';

export type MaintenanceLog = {
    id: string;
    log: string;
    status: MaintenanceStatus;
    logged_at: string;
    verified_at: string | null;
    logged_by?: { id: string; name: string } | null;
    verified_by?: { id: string; name: string } | null;
};

export type MaintenanceFile = {
    id: string;
    file: string | null;
    file_url: string | null;
    description: string | null;
};

export type RoomMaintenance = {
    id: string;
    room_id: string;
    reported_by_id: string;
    issue_description: string;
    status: MaintenanceStatus;
    reported_at: string;
    resolved_at: string | null;
    room?: {
        id: string;
        name: string;
        code: string;
        capacity?: number;
        building?: { id: string; name: string } | null;
    } | null;
    reported_by?: { id: string; name: string; emp_number?: string } | null;
    room_maintenance_request_logs?: MaintenanceLog[];
    room_maintenance_request_logs_count?: number;
    room_maintenance_request_files?: MaintenanceFile[];
};

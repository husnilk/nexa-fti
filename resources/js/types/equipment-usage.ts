/** A piece of equipment as the loan and distribution pickers offer it. */
export type EquipmentOption = {
    id: string;
    equipment_number: string;
    serial_number: string | null;
    /** Brand and model name, e.g. "Epson EB-X51". */
    model: string;
};

/** The equipment a loan or distribution names, as its pages show it. */
export type EquipmentSummary = {
    id: string;
    equipment_number: string;
    serial_number: string | null;
    condition: string;
    status: string;
    equipment_model?: {
        id: string;
        model_name: string;
        brand: string | null;
    } | null;
};

export type EquipmentLoanStatus =
    | 'requested'
    | 'approved'
    | 'borrowed'
    | 'rejected'
    | 'returned';

export type EquipmentLoanApproval = {
    id: string;
    status: 'pending' | 'approved' | 'rejected';
    notes: string | null;
    approved_at: string | null;
    approver?: { id: string; name: string } | null;
};

export type EquipmentLoan = {
    id: string;
    equipment_id: string;
    borrower_id: string;
    planned_start_date: string;
    planned_return_date: string;
    actual_start_date: string | null;
    actual_return_date: string | null;
    purpose: string | null;
    status: EquipmentLoanStatus;
    created_at: string;
    /** On loan and past the date it was due back. */
    is_overdue: boolean;
    equipment?: EquipmentSummary | null;
    borrower?: { id: string; name: string; email?: string } | null;
    approved_by?: { id: string; name: string } | null;
    equipment_usage_approvals?: EquipmentLoanApproval[];
    /** What the signed-in user may do with the loan right now. */
    can: { decide: boolean; return: boolean; edit: boolean; delete: boolean };
};

export type EquipmentDistributionStatus =
    | 'pending'
    | 'accepted'
    | 'rejected'
    | 'returned'
    | 'lost'
    | 'damaged';

export type EquipmentDistributionRecord = {
    id: string;
    equipment_id: string;
    employee_id: string | null;
    room_id: string | null;
    assigned_date: string;
    returned_date: string | null;
    status: EquipmentDistributionStatus;
    notes: string | null;
    created_at: string;
    equipment?: EquipmentSummary | null;
    employee?: { id: string; name: string; emp_number?: string | null } | null;
    room?: {
        id: string;
        name: string;
        code: string;
        responsible_employee_id: string | null;
        responsible_employee?: { id: string; name: string } | null;
    } | null;
    /** What the signed-in user may do with the distribution right now. */
    can: { respond: boolean; return: boolean; edit: boolean; delete: boolean };
};

/** What the distribution form offers. */
export type EquipmentDistributionOptions = {
    equipment: EquipmentOption[];
    employees: { id: string; name: string; emp_number: string | null }[];
    rooms: { id: string; name: string; code: string }[];
};

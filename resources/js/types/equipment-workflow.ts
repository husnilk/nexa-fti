/** An employee as the equipment workflow pages receive them. */
export type EquipmentWorkflowPerson = {
    id: string;
    name: string;
    emp_number?: string | null;
};

/* Maintenance requests */

export type EquipmentMaintenanceStatus =
    | 'open'
    | 'in_progress'
    | 'resolved'
    | 'closed'
    | 'rejected';

export type EquipmentMaintenancePriority = 'low' | 'medium' | 'high';

/** A piece of equipment a problem can be reported for. */
export type MaintenanceEquipmentOption = {
    id: string;
    equipment_number: string;
    serial_number: string | null;
    model: string | null;
};

/** One entry in a maintenance request's work log. */
export type EquipmentMaintenanceLog = {
    id: string;
    activity_date: string;
    description: string;
    cost: string | number | null;
    performed_by: string | null;
    status: 'in_progress' | 'resolved';
};

export type EquipmentMaintenance = {
    id: string;
    equipment_id: string;
    reported_by_id: string;
    report_date: string;
    problem_description: string;
    priority: EquipmentMaintenancePriority;
    status: EquipmentMaintenanceStatus;
    notes: string | null;
    photo: string | null;
    estimated_cost: string | number | null;
    actual_cost: string | number | null;
    created_at: string;
    equipment?: {
        id: string;
        equipment_number: string;
        serial_number: string | null;
        condition?: string;
        status?: string;
        equipment_model?: {
            id: string;
            brand: string | null;
            model_name: string;
        } | null;
    } | null;
    reported_by_employee?: EquipmentWorkflowPerson | null;
    equipment_maintenance_activities?: EquipmentMaintenanceLog[];
    equipment_maintenance_activities_count?: number;
    can?: {
        update: boolean;
        respond: boolean;
        verify: boolean;
        delete: boolean;
    };
};

/* Procurements */

export type EquipmentProcurementStatus =
    | 'draft'
    | 'pending'
    | 'approved'
    | 'rejected'
    | 'completed'
    | 'cancelled';

/** An equipment model a procurement line can ask for. */
export type ProcurementModelOption = {
    id: string;
    name: string;
    category: string | null;
};

export type EquipmentProcurementLine = {
    id: string;
    equipment_model_id: string | null;
    name: string;
    specification: string | null;
    quantity: number;
    estimated_unit_price: string | number | null;
    equipment_model?: {
        id: string;
        brand: string | null;
        model_name: string;
    } | null;
};

export type EquipmentProcurementDecision = {
    id: string;
    status: 'pending' | 'approved' | 'rejected';
    notes: string | null;
    approved_at: string | null;
    approver?: EquipmentWorkflowPerson | null;
};

export type EquipmentProcurementReceipt = {
    id: string;
    receipt_number: string;
    receipt_date: string;
    supplier_name: string | null;
    invoice_number: string | null;
    equipment_receipt_items_count?: number;
};

export type EquipmentProcurementRecord = {
    id: string;
    procurement_number: string;
    title: string;
    description: string | null;
    request_date: string;
    status: EquipmentProcurementStatus;
    approved_at: string | null;
    created_at: string;
    requester?: EquipmentWorkflowPerson | null;
    approver?: EquipmentWorkflowPerson | null;
    equipment_procurement_items?: EquipmentProcurementLine[];
    equipment_procurement_items_count?: number;
    equipment_procurement_items_sum_quantity?: string | number | null;
    estimated_total?: string | number | null;
    equipment_procurement_approvals?: EquipmentProcurementDecision[];
    equipment_receipts?: EquipmentProcurementReceipt[];
};

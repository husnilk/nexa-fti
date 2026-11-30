/** Inventory procurement and request workflows, with their receipts and issues. */

export type ProcurementStatus = 'draft' | 'submitted' | 'approved' | 'rejected';

export type InventoryRequestStatus =
    | 'pending'
    | 'approved'
    | 'rejected'
    | 'fulfilled';

/** An employee as the workflow pages show them. */
export interface InventoryPerson {
    id: string;
    name: string;
    emp_number?: string | null;
}

/** An item as a workflow line refers to it. */
export interface InventoryItemRef {
    id: string;
    name: string;
    code: string;
    unit: string;
}

/** An item the procurement and request forms can pick, with its stock on hand. */
export interface InventoryItemOption extends InventoryItemRef {
    stock: number;
}

export interface InventoryProcurementItem {
    id: string;
    inventory_procurement_id: string;
    item_id: string | null;
    item_name: string | null;
    quantity: number;
    item?: InventoryItemRef | null;
}

export interface InventoryProcurementApproval {
    id: string;
    approver_id: string;
    level: number;
    status: 'approved' | 'rejected';
    notes: string | null;
    approved_at: string | null;
    approver?: InventoryPerson | null;
}

export interface InventoryReceipt {
    id: string;
    inventory_procurement_id: string | null;
    warehouse_id: string;
    receipt_number: string;
    receipt_date: string;
    /** The receiver; the pages always load it under the id column's key. */
    received_by: InventoryPerson | null;
    created_at?: string;
    warehouse?: { id: string; name: string } | null;
    inventory_procurement?: Pick<
        InventoryProcurement,
        'id' | 'request_number' | 'title'
    > | null;
}

export interface InventoryProcurement {
    id: string;
    request_number: string;
    title: string;
    status: ProcurementStatus;
    /** The filer's id, or the filer once loaded. */
    created_by: InventoryPerson | string | null;
    approved_at: string | null;
    created_at: string;
    updated_at?: string;
    inventory_procurement_items_count?: number;
    inventory_procurement_items_sum_quantity?: number | null;
    inventory_receipts_count?: number;
    inventory_procurement_items?: InventoryProcurementItem[];
    inventory_procurement_approvals?: InventoryProcurementApproval[];
    inventory_receipts?: InventoryReceipt[];
}

export interface InventoryRequestItem {
    id: string;
    inventory_request_id: string;
    item_id: string | null;
    item_name: string | null;
    specification: string | null;
    quantity: number;
    item?: InventoryItemRef | null;
}

export interface InventoryRequestApproval {
    id: string;
    approver_id: string;
    status: 'approved' | 'rejected';
    notes: string | null;
    action_date: string | null;
    approver?: InventoryPerson | null;
}

export interface InventoryIssue {
    id: string;
    inventory_request_id: string;
    warehouse_id: string;
    issue_number: string;
    issue_date: string;
    /** The issuer; the pages always load it under the id column's key. */
    issued_by: InventoryPerson | null;
    created_at?: string;
    warehouse?: { id: string; name: string } | null;
    inventory_request?: Pick<InventoryRequest, 'id' | 'request_number'> | null;
}

export interface InventoryRequest {
    id: string;
    request_number: string;
    employee_id: string;
    request_date: string;
    status: InventoryRequestStatus;
    /** The approver's id, or the approver once loaded. */
    approved_by: InventoryPerson | string | null;
    approved_at: string | null;
    created_at: string;
    updated_at?: string;
    employee?: InventoryPerson | null;
    inventory_request_items_count?: number;
    inventory_request_items_sum_quantity?: number | null;
    inventory_issues_count?: number;
    inventory_request_items?: InventoryRequestItem[];
    inventory_request_approvals?: InventoryRequestApproval[];
    inventory_issues?: InventoryIssue[];
}

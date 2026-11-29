export type TransferStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

type NamedRef = { id: string; name: string };

export type EmployeeTransfer = {
    id: string;
    employee_id: string;
    original_organization_id: string;
    destination_organization_id: string;
    transfer_date: string;
    decree_number: string;
    requested_at: string;
    approved_at: string | null;
    rejected_at: string | null;
    rejected_reason: string | null;
    cancelled_at: string | null;
    status: TransferStatus;
    /** outgoing: requested into the user's organization; incoming: out of it. */
    direction: 'incoming' | 'outgoing';
    employee: (NamedRef & { emp_number: string }) | null;
    original_organization: NamedRef | null;
    destination_organization: NamedRef | null;
    requester: NamedRef | null;
    approver: NamedRef | null;
    rejecter: NamedRef | null;
    can: { decide: boolean; cancel: boolean };
};

export type TransferableEmployee = {
    id: string;
    name: string;
    emp_number: string;
    organization_id: string;
    organization: NamedRef | null;
};

export type TransferOrganization = NamedRef;

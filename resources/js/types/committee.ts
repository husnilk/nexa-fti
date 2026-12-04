export type CommitteeStatus = 'draft' | 'active' | 'completed' | 'cancelled';
export type CommitteeTaskStatus =
    | 'open'
    | 'in_progress'
    | 'completed'
    | 'cancelled';
export type CommitteeTaskPriority = 'low' | 'medium' | 'high';
export type CommitteeApprovalStatus =
    | 'draft'
    | 'submitted'
    | 'approved'
    | 'rejected';
export type CommitteeDocumentType =
    | 'proposal'
    | 'tor'
    | 'budget'
    | 'report'
    | 'photo'
    | 'certificate'
    | 'other';

/** A staff member as offered in the chair and member pickers. */
export type CommitteeEmployee = {
    id: string;
    name: string;
    emp_number: string | null;
};

/** An employee named on a record (who prepared, approved, uploaded…). */
export type CommitteePersonRef = { id: string; name: string } | null;

export type CommitteeOrganization = { id: string; name: string };

export interface CommitteeMember {
    id: string;
    committee_id: string;
    user_id: string | null;
    external_name: string | null;
    supervisor_id: string | null;
    role: string;
    is_leader: boolean;
    user?: { id: string; name: string } | null;
}

export interface CommitteeTaskProgress {
    id: string;
    committee_task_id: string;
    progress_date: string;
    progress_percentage: string;
    description: string;
    /** The employee who logged it (the relation replaces the raw id). */
    created_by: CommitteePersonRef;
}

export interface CommitteeTask {
    id: string;
    committee_id: string;
    title: string;
    description: string | null;
    assigned_to: string | null;
    start_date: string | null;
    due_date: string | null;
    priority: CommitteeTaskPriority;
    status: CommitteeTaskStatus;
    completion_percentage: string;
    committee_task_progresses?: CommitteeTaskProgress[];
}

export interface CommitteeBudgetItem {
    id: string;
    committee_budget_id: string;
    category: string;
    description: string;
    quantity: string;
    unit_price: string;
    total_amount: string;
    notes: string | null;
}

export interface CommitteeBudget {
    id: string;
    committee_id: string;
    budget_number: string;
    title: string;
    prepared_at: string;
    status: CommitteeApprovalStatus;
    approved_at: string | null;
    prepared_by: CommitteePersonRef;
    approved_by: CommitteePersonRef;
    committee_budget_items?: CommitteeBudgetItem[];
}

export interface CommitteeExpenseItem {
    id: string;
    committee_expense_id: string;
    committee_budget_item_id: string | null;
    description: string;
    quantity: string;
    unit_price: string;
    total_amount: string;
    receipt_number: string | null;
    receipt_file: string | null;
}

export interface CommitteeExpense {
    id: string;
    committee_id: string;
    expense_number: string;
    expense_date: string;
    description: string | null;
    status: CommitteeApprovalStatus;
    approved_at: string | null;
    submitted_by: CommitteePersonRef;
    approved_by: CommitteePersonRef;
    committee_expense_items?: CommitteeExpenseItem[];
}

export interface CommitteeDocument {
    id: string;
    committee_id: string;
    title: string;
    document_type: CommitteeDocumentType;
    file_path: string;
    uploaded_at: string;
    uploaded_by: CommitteePersonRef;
}

export interface CommitteeProgress {
    id: string;
    committee_id: string;
    progress_date: string;
    progress_percentage: string;
    summary: string;
    issues: string | null;
    risks: string | null;
    next_plan: string | null;
    reported_by: CommitteePersonRef;
}

export interface Committee {
    id: string;
    code: string;
    name: string;
    objective: string | null;
    expected_outcome: string | null;
    start_date: string;
    end_date: string;
    status: CommitteeStatus;
    chairman_id: string | null;
    organization_id: string | null;
    description: string | null;
    chairman?: CommitteeEmployee | null;
    organization?: CommitteeOrganization | null;
    committee_members_count?: number;
    committee_members?: CommitteeMember[];
    committee_tasks?: CommitteeTask[];
    committee_budgets?: CommitteeBudget[];
    committee_expenses?: CommitteeExpense[];
    committee_documents?: CommitteeDocument[];
    committee_progresses?: CommitteeProgress[];
}

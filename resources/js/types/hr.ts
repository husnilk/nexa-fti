export interface Employee {
    id: string;
    emp_number: string;
    id_card_number?: string;
    tax_id_number?: string;
    name: string;
    birth_place?: string;
    birth_date?: string;
    email: string;
    gender: string;
    religion?: string;
    marital_status?: string;
    address?: string;
    phone?: string;
    join_date: string;
    status: number;
    employment_type_id?: string;
    supervisor_id?: string | null;
    organization_id?: string | null;
    organization?: NamedRecord | null;
    employment_type?: {
        employee_type: { name: string };
        employment_contract: { name: string };
    };
    lecturer?: any;
    staff?: any;
    family_members?: any[];
    rank_histories?: EmployeeRankHistory[];
    created_at: string;
    updated_at: string;
}

export interface EmployeeRank {
    id: string;
    code: string;
    name: string;
    order: number;
    description?: string;
    created_at?: string;
    updated_at?: string;
}

export type AttendanceStatus =
    | 'present'
    | 'absent'
    | 'leave'
    | 'overtime'
    | 'holiday';

/** One employee's attendance on one day. Times are ISO datetimes. */
export interface EmployeeAttendance {
    id: string;
    employee_id: string;
    employee?: { id: string; name: string; emp_number: string };
    date: string;
    check_in: string | null;
    check_out: string | null;
    break_in: string | null;
    break_out: string | null;
    status: AttendanceStatus;
    notes: string | null;
}

/** A public holiday or other non-working day. */
export interface Holiday {
    id: string;
    date: string;
    name: string;
    /** A cuti bersama day set by Presidential decree rather than a public holiday. */
    is_collective_leave: boolean;
}

/** An employee offered in the attendance form. */
export interface AttendanceEmployeeOption {
    id: string;
    name: string;
    emp_number: string;
}

/** An employee rank row on the Employee Ranks page. */
export interface EmployeeRankRow extends EmployeeRank {
    histories_count: number;
}

/** An employee type row on the Employee Types page. */
export interface EmployeeTypeRow {
    id: string;
    name: string;
    description: string | null;
    employment_types_count: number;
}

/** An employment contract row on the Employment Contracts page. */
export interface EmploymentContractRow {
    id: number;
    name: string;
    description: string | null;
    employment_types_count: number;
}

/** An employment type row (employee type × contract) on the Employment Types page. */
export interface EmploymentTypeRow {
    id: string;
    employee_type_id: string;
    employment_contract_id: number;
    employee_type?: { id: string; name: string };
    employment_contract?: { id: number; name: string };
    employees_count: number;
}

export interface EmployeeRankHistory {
    id: string;
    employee_id: string;
    employee_rank_id: string;
    start_date: string;
    end_date?: string;
    effective_date: string;
    decree_number: string;
    decree_date: string;
    decree_file?: string;
    remarks?: string;
    rank?: EmployeeRank;
    created_at?: string;
    updated_at?: string;
}

export interface NamedRecord {
    id: string;
    name: string;
}

export interface FunctionalPositionOption extends NamedRecord {
    code?: string;
    level?: number;
}

export interface EmployeePositionHistory {
    id: string;
    position_id: string;
    start_date: string;
    end_date?: string | null;
    decree_number: string;
    decree_date: string;
    document?: string | null;
    position?: NamedRecord | null;
}

export interface EmployeeEducationHistory {
    id: string;
    degree: string;
    institution: string;
    major?: string | null;
    start_year: number | string;
    end_year: number | string;
    gpa?: number | string | null;
    certificate_file?: string | null;
}

export interface EmployeeCertification {
    id: string;
    name: string;
    institution: string;
    certification_number?: string | null;
    issue_date?: string | null;
    expiry_date?: string | null;
    certificate_file?: string | null;
}

export interface EmployeeFamilyMember {
    id: number;
    name: string;
    relationship: string;
    gender: string;
    birth_place?: string | null;
    birth_date?: string | null;
    id_card_number?: string | null;
    occupation?: string | null;
    phone?: string | null;
    is_dependent: boolean;
    notes?: string | null;
}

export interface FunctionalPositionHistory {
    id: string;
    functional_position_id: string;
    start_date: string;
    decree_number: string;
    decree_date: string;
    decree_signer?: string | null;
    certificate_file?: string | null;
    source?: string | null;
    functional_position?: NamedRecord | null;
}

export interface NomenclatureClassificationHistory {
    id: string;
    nomenclature_classification_id: string;
    start_date: string;
    end_date?: string | null;
    decree_number: string;
    decree_date: string;
    decree_signer?: string | null;
    decree_file?: string | null;
    nomenclature_classification?: NamedRecord | null;
}

export interface EmployeeDetail extends Employee {
    supervisor?: Pick<Employee, 'id' | 'name' | 'emp_number'> | null;
    lecturer?: {
        id: string;
        academic_rank?: string | null;
        nuptk?: string | null;
        expertise?: string | null;
        functional_position?: NamedRecord | null;
    } | null;
    staff?: {
        id: string;
        skills?: string | null;
        position?: NamedRecord | null;
        nomenclature_classification_histories?: NomenclatureClassificationHistory[];
    } | null;
    functional_histories?: FunctionalPositionHistory[];
    position_histories?: EmployeePositionHistory[];
    education_histories?: EmployeeEducationHistory[];
    certifications?: EmployeeCertification[];
    family_members?: EmployeeFamilyMember[];
}

export type * from './leave';
export type * from './overtime';

export type AssignmentStatus =
    | 'assigned'
    | 'in_progress'
    | 'delegated'
    | 'completed'
    | 'cancelled';

export type AssignmentPriority = 'low' | 'medium' | 'high';

/** A progress entry logged against an assignment. */
export interface AssignmentProgressEntry {
    id: number;
    description: string | null;
    progress_date: string;
    status: 'in_progress' | 'completed';
    employee_id: string;
    employee?: { id: string; name: string } | null;
}

/** A task given by one employee to another. */
export interface Assignment {
    id: number;
    title: string;
    description: string | null;
    assigned_by: string;
    assigned_to: string;
    parent_id: number | null;
    start_date: string | null;
    due_date: string | null;
    status: AssignmentStatus;
    priority: AssignmentPriority;
    assigned_by_employee?: {
        id: string;
        name: string;
        emp_number?: string;
    } | null;
    assigned_to_employee?: {
        id: string;
        name: string;
        emp_number?: string;
    } | null;
    parent?: { id: number; title: string } | null;
    progresses?: AssignmentProgressEntry[];
}

/** A training course and the employees who followed it. */
export interface Training {
    id: string;
    title: string;
    description: string | null;
    provider: string;
    location: string | null;
    start_date: string;
    end_date: string;
    hours: number | null;
    certificate_file: string | null;
    certificate_url: string | null;
    employees?: { id: string; name: string; emp_number?: string }[];
    employees_count?: number;
}

/** A certification an employee holds. */
export interface Certification {
    id: string;
    employee_id: string;
    name: string;
    institution: string;
    certification_number: string | null;
    issue_date: string;
    expiry_date: string | null;
    certificate_file: string | null;
    certificate_url: string | null;
    employee?: { id: string; name: string; emp_number: string } | null;
}

/** Where a record came from: null when entered by hand, e.g. 'SISTER'. */
type RecordSource = string | null;

/** The employee's trainings, research, community services, publications and books. */
export interface EmployeeActivities {
    trainings: {
        id: string;
        title: string;
        provider: string;
        location?: string | null;
        start_date: string;
        end_date: string;
        hours?: number | null;
        source: RecordSource;
    }[];
    research: {
        id: string;
        title: string;
        start_date: string;
        end_date?: string | null;
        funding_source?: string | null;
        status: 'proposed' | 'ongoing' | 'completed';
        source: RecordSource;
        research_members: { id: string; role?: string | null }[];
    }[];
    community_services: {
        id: string;
        title: string;
        location: string;
        start_date: string;
        end_date?: string | null;
        funding_source?: string | null;
        status: 'proposed' | 'ongoing' | 'completed';
        source: RecordSource;
        community_service_members: { id: string; role?: string | null }[];
    }[];
    publications: {
        id: string;
        title: string;
        publication_date: string;
        doi?: string | null;
        source: RecordSource;
        journal_publication?: {
            journal_name: string;
            quartile?: string | null;
        } | null;
        conference_proceeding?: { conference_name: string } | null;
    }[];
    books: {
        id: string;
        title: string;
        type: string;
        publisher?: string | null;
        publication_year?: number | null;
        isbn?: string | null;
        source: RecordSource;
    }[];
}

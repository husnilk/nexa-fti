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

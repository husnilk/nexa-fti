export type StudentStatus =
    | 'active'
    | 'inactive'
    | 'graduated'
    | 'withdrawn'
    | 'on_leave';

export interface Student {
    id: string;
    name: string;
    reg_no: string;
    reg_date: string;
    birth_place: string;
    birth_date: string;
    gender: 'male' | 'female';
    religion: string;
    email: string;
    campus_email?: string | null;
    phone_no?: string | null;
    home_address?: string | null;
    home_town?: string | null;
    home_province?: string | null;
    home_postalcode?: string | null;
    current_address?: string | null;
    current_town?: string | null;
    current_province?: string | null;
    current_postalcode?: string | null;
    department_id: string;
    year: number;
    status: StudentStatus;
    advisor_id?: string | null;
    photo?: string | null;
    department?: { id: string; name: string } | null;
    advisor?: {
        id: string;
        employee?: { id: string; name: string } | null;
    } | null;
    created_at?: string;
}

/** A department or academic advisor offered by the student form. */
export interface StudentFormOption {
    id: string;
    name: string;
}

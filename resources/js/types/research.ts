import type { Publication } from './publication';

export type ResearchStatus = 'proposed' | 'ongoing' | 'completed';

/** A user who can be named as a member or author; staff carry an employee number. */
export type AcademicPerson = {
    id: string;
    name: string;
    emp_number: string | null;
};

/** The name of the user behind a member, author or book author. */
export type AcademicUser = {
    id: string;
    name: string;
};

export interface Research {
    id: string;
    title: string;
    description: string | null;
    start_date: string;
    end_date: string | null;
    funding_source: string | null;
    budget: string | number | null;
    status: ResearchStatus;
    research_members_count?: number;
    publications_count?: number;
    research_members?: ResearchMember[];
    publications?: Publication[];
    created_at: string;
    updated_at: string;
}

export interface ResearchMember {
    id: string;
    research_id: string;
    user_id: string;
    role: string | null;
    user?: AcademicUser | null;
    created_at: string;
    updated_at: string;
}

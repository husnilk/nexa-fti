export interface OrganizationTypeOption {
    id: string;
    name: string;
    level: number;
}

export interface Organization {
    id: string;
    parent_id: string | null;
    organization_type_id: string;
    name: string;
    code: string;
    is_active: boolean;
    description: string | null;
    parent?: Organization | null;
    organization_type?: OrganizationTypeOption | null;
    created_at: string;
}

export type OrganizationParentOption = Pick<Organization, 'id' | 'name'>;

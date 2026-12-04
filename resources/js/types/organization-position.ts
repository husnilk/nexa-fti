import type { Position, PositionResponsibility } from '@/types/position';

export type OrganizationPositionPosition = Pick<
    Position,
    'id' | 'name' | 'grade' | 'job_value' | 'cg' | 'skp_point' | 'is_active'
> & {
    parent?: Pick<Position, 'id' | 'name'> | null;
    responsibilities?: PositionResponsibility[];
};

export interface OrganizationPositionOrganization {
    id: string;
    name: string;
    code: string;
    is_active?: boolean;
    parent?: { id: string; name: string } | null;
    organization_type?: { id: string; name: string; level: number } | null;
}

export interface OrganizationPosition {
    id: number;
    organization_id: string;
    position_id: string;
    grade: number;
    job_value: number;
    cg: number;
    is_active: boolean;
    organization?: OrganizationPositionOrganization | null;
    position?: OrganizationPositionPosition | null;
    created_at: string;
    updated_at: string;
}

export type OrganizationOption = Pick<
    OrganizationPositionOrganization,
    'id' | 'name' | 'code'
>;

export type PositionDefaultsOption = OrganizationPositionPosition;

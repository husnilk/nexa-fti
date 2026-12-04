export interface PositionResponsibility {
    id: string;
    position_id: string;
    title: string;
    description: string | null;
    type: 'primary' | 'secondary';
    order: number;
    created_at: string;
}

export interface PositionOrganization {
    id: number;
    grade: number;
    job_value: number;
    cg: number;
    is_active: boolean;
    organization?: {
        id: string;
        name: string;
        code: string;
        is_active: boolean;
    } | null;
}

export interface Position {
    id: string;
    parent_id: string | null;
    name: string;
    grade: number;
    job_value: number;
    cg: number;
    skp_point: number;
    is_active: number;
    qualification: string | null;
    description: string | null;
    parent?: Pick<Position, 'id' | 'name'> | null;
    children?: Position[];
    children_count?: number;
    responsibilities?: PositionResponsibility[];
    organization_positions?: PositionOrganization[];
    organization_positions_count?: number;
    employee_position_histories_count?: number;
    created_at: string;
}

export type PositionOption = Pick<Position, 'id' | 'name'>;

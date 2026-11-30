import type { Permission } from '@/types';

export interface Role {
    uuid: string;
    name: string;
    guard_name?: string;
    /** Built-in roles cannot be deleted or renamed. */
    is_protected: boolean;
    permissions: Permission[];
    users_count?: number;
    created_at: string;
}

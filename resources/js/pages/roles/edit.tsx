import { __ } from '@/lib/i18n';
import { RoleForm } from '@/pages/roles/components/role-form';
import { index as rolesIndex } from '@/routes/roles';
import type { Permission } from '@/types';
import type { Role } from '@/types/role';

export default function EditRole({
    role,
    permissions,
}: {
    role: Role;
    permissions: Permission[];
}) {
    return <RoleForm role={role} permissions={permissions} />;
}

EditRole.layout = {
    breadcrumbs: [
        { title: __('System'), href: '#' },
        { title: __('Roles'), href: rolesIndex() },
        { title: __('Edit'), href: '' },
    ],
};

import { __ } from '@/lib/i18n';
import { RoleForm } from '@/pages/roles/components/role-form';
import { index as rolesIndex } from '@/routes/roles';
import type { Permission } from '@/types';

export default function CreateRole({
    permissions,
}: {
    permissions: Permission[];
}) {
    return <RoleForm role={null} permissions={permissions} />;
}

CreateRole.layout = {
    breadcrumbs: [
        { title: __('System'), href: '#' },
        { title: __('Roles'), href: rolesIndex() },
        { title: __('Create'), href: '' },
    ],
};

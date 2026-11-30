import { Head, router, usePage } from '@inertiajs/react';
import { CircleOff, Layers, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import EmploymentTypeController from '@/actions/App/Http/Controllers/Acl/EmploymentTypeController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { HrConfigurationMenu } from '@/pages/employees/components/hr-configuration-menu';
import { MasterDataRowActions } from '@/pages/employees/components/master-data-row-actions';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as employeesIndex } from '@/routes/employees';
import { index as employmentTypesIndex } from '@/routes/employment-types';
import type { Auth } from '@/types';
import type { EmploymentTypeRow } from '@/types/hr';
import { EmploymentTypeFormModal } from './components/employment-type-form-modal';

type PageProps = {
    auth: Auth;
    employmentTypes: EmploymentTypeRow[];
    employeeTypes: { id: string; name: string }[];
    employmentContracts: { id: number; name: string }[];
};

function employmentTypeLabel(type: EmploymentTypeRow | null): string {
    if (!type) {
        return '';
    }

    return `${type.employee_type?.name ?? '?'} · ${type.employment_contract?.name ?? '?'}`;
}

export default function EmploymentTypeIndex({
    employmentTypes,
    employeeTypes,
    employmentContracts,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'employment.manage');

    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EmploymentTypeRow | null>(null);
    const [deleting, setDeleting] = useState<EmploymentTypeRow | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const term = search.trim().toLowerCase();
    const visible = employmentTypes.filter((type) =>
        employmentTypeLabel(type).toLowerCase().includes(term),
    );
    const employeeCount = employmentTypes.reduce(
        (sum, type) => sum + type.employees_count,
        0,
    );
    const unusedCount = employmentTypes.filter(
        (type) => type.employees_count === 0,
    ).length;
    const columnCount = mayManage ? 4 : 3;

    function openForm(type: EmploymentTypeRow | null): void {
        setEditing(type);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyType(): void {
        if (!deleting) {
            return;
        }

        router.delete(EmploymentTypeController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setDeleteProcessing(true),
            onFinish: () => {
                setDeleteProcessing(false);
                setDeleting(null);
            },
        });
    }

    return (
        <>
            <Head title={__('Employment Types')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Employment Types')}
                    description={__(
                        'Combinations of employee type and contract that can be assigned to an employee.',
                    )}
                    actions={
                        <>
                            <HrConfigurationMenu current="employment-types" />
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Employment Type')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Employment Types')}
                        icon={<Layers className="size-5" />}
                        value={employmentTypes.length}
                    />
                    <Stat
                        label={__('Assigned Employees')}
                        icon={<Users className="size-5" />}
                        value={employeeCount}
                        hint={__('Across all employment types')}
                    />
                    <Stat
                        label={__('Not in Use')}
                        icon={<CircleOff className="size-5" />}
                        value={unusedCount}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__(
                                'Search employee type or contract...',
                            )}
                        />
                    }
                    footer={
                        visible.length > 0 &&
                        __('Showing :count of :total employment types', {
                            count: visible.length,
                            total: employmentTypes.length,
                        })
                    }
                >
                    <table className="w-full min-w-[640px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">
                                    {__('Employee Type')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Employment Contract')}
                                </th>
                                <th className="w-48 px-6 py-3 text-right">
                                    {__('Employees')}
                                </th>
                                {mayManage && (
                                    <th className="w-16 px-6 py-3">
                                        <span className="sr-only">
                                            {__('Actions')}
                                        </span>
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {visible.length === 0 ? (
                                <tr>
                                    <td colSpan={columnCount}>
                                        {employmentTypes.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <Layers className="size-6" />
                                                }
                                                title={__(
                                                    'No employment types yet',
                                                )}
                                                description={__(
                                                    'Combine an employee type with a contract to create an employment type.',
                                                )}
                                                action={
                                                    mayManage && (
                                                        <Button
                                                            variant="outline"
                                                            onClick={() =>
                                                                openForm(null)
                                                            }
                                                            className="cursor-pointer gap-2"
                                                        >
                                                            <Plus className="size-4" />
                                                            {__(
                                                                'Add Employment Type',
                                                            )}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <Layers className="size-6" />
                                                }
                                                title={__(
                                                    'No employment types match your search',
                                                )}
                                            />
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                visible.map((type) => (
                                    <tr
                                        key={type.id}
                                        onClick={
                                            mayManage
                                                ? () => openForm(type)
                                                : undefined
                                        }
                                        className={
                                            mayManage ? tableRowClass : ''
                                        }
                                    >
                                        <td className="px-6 py-4 font-medium text-foreground">
                                            {type.employee_type?.name ??
                                                __('Unknown')}
                                        </td>
                                        <td className="px-6 py-4">
                                            <Badge variant="outline">
                                                {type.employment_contract
                                                    ?.name ?? __('Unknown')}
                                            </Badge>
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {type.employees_count}
                                        </td>
                                        {mayManage && (
                                            <td
                                                className="px-6 py-4"
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
                                            >
                                                <MasterDataRowActions
                                                    onEdit={() =>
                                                        openForm(type)
                                                    }
                                                    onDelete={() =>
                                                        setDeleting(type)
                                                    }
                                                    deleteBlockedReason={
                                                        type.employees_count > 0
                                                            ? __(
                                                                  'Assigned to employees',
                                                              )
                                                            : null
                                                    }
                                                />
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <EmploymentTypeFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                employmentType={editing}
                employeeTypes={employeeTypes}
                employmentContracts={employmentContracts}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Employment Type')}
                description={__(
                    'Delete the employment type ":name"? This cannot be undone.',
                    { name: employmentTypeLabel(deleting) },
                )}
                processing={deleteProcessing}
                onCancel={() => setDeleting(null)}
                onConfirm={destroyType}
            />
        </>
    );
}

EmploymentTypeIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Employees'), href: employeesIndex() },
        { title: __('Employment Types'), href: employmentTypesIndex() },
    ],
};

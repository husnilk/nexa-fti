import { Head, router, usePage } from '@inertiajs/react';
import { CircleOff, Layers, Plus, Tags } from 'lucide-react';
import { useState } from 'react';
import EmployeeTypeController from '@/actions/App/Http/Controllers/Acl/EmployeeTypeController';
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
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { HrConfigurationMenu } from '@/pages/employees/components/hr-configuration-menu';
import { MasterDataRowActions } from '@/pages/employees/components/master-data-row-actions';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as employeeTypesIndex } from '@/routes/employee-types';
import { index as employeesIndex } from '@/routes/employees';
import type { Auth } from '@/types';
import type { EmployeeTypeRow } from '@/types/hr';
import { EmployeeTypeFormModal } from './components/employee-type-form-modal';

type PageProps = {
    auth: Auth;
    employeeTypes: EmployeeTypeRow[];
};

export default function EmployeeTypeIndex({ employeeTypes }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'employment.manage');

    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EmployeeTypeRow | null>(null);
    const [deleting, setDeleting] = useState<EmployeeTypeRow | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const term = search.trim().toLowerCase();
    const visible = employeeTypes.filter(
        (type) =>
            type.name.toLowerCase().includes(term) ||
            (type.description ?? '').toLowerCase().includes(term),
    );
    const linkCount = employeeTypes.reduce(
        (sum, type) => sum + type.employment_types_count,
        0,
    );
    const unusedCount = employeeTypes.filter(
        (type) => type.employment_types_count === 0,
    ).length;
    const columnCount = mayManage ? 4 : 3;

    function openForm(type: EmployeeTypeRow | null): void {
        setEditing(type);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyType(): void {
        if (!deleting) {
            return;
        }

        router.delete(EmployeeTypeController.destroy.url(deleting.id), {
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
            <Head title={__('Employee Types')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Employee Types')}
                    description={__(
                        'Categories of employees, such as lecturers or administrative staff.',
                    )}
                    actions={
                        <>
                            <HrConfigurationMenu current="employee-types" />
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Employee Type')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Employee Types')}
                        icon={<Tags className="size-5" />}
                        value={employeeTypes.length}
                    />
                    <Stat
                        label={__('Employment Types')}
                        icon={<Layers className="size-5" />}
                        value={linkCount}
                        hint={__('Across all employee types')}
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
                            placeholder={__('Search name or description...')}
                        />
                    }
                    footer={
                        visible.length > 0 &&
                        __('Showing :count of :total employee types', {
                            count: visible.length,
                            total: employeeTypes.length,
                        })
                    }
                >
                    <table className="w-full min-w-[640px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Name')}</th>
                                <th className="px-6 py-3">
                                    {__('Description')}
                                </th>
                                <th className="w-48 px-6 py-3 text-right">
                                    {__('Employment Types')}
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
                                        {employeeTypes.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <Tags className="size-6" />
                                                }
                                                title={__(
                                                    'No employee types yet',
                                                )}
                                                description={__(
                                                    'Add the first employee type to start classifying employees.',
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
                                                                'Add Employee Type',
                                                            )}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <Tags className="size-6" />
                                                }
                                                title={__(
                                                    'No employee types match your search',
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
                                            {type.name}
                                        </td>
                                        <td className="px-6 py-4 text-muted-foreground">
                                            <span className="line-clamp-2">
                                                {type.description || '—'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {type.employment_types_count}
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
                                                        type.employment_types_count >
                                                        0
                                                            ? __(
                                                                  'In use by employment types',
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

            <EmployeeTypeFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                employeeType={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Employee Type')}
                description={__(
                    'Delete the employee type ":name"? This cannot be undone.',
                    { name: deleting?.name ?? '' },
                )}
                processing={deleteProcessing}
                onCancel={() => setDeleting(null)}
                onConfirm={destroyType}
            />
        </>
    );
}

EmployeeTypeIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Employees'), href: employeesIndex() },
        { title: __('Employee Types'), href: employeeTypesIndex() },
    ],
};

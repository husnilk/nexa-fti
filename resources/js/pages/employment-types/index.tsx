import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Layers, Plus } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import EmploymentTypeController from '@/actions/App/Http/Controllers/Acl/EmploymentTypeController';
import {
    ConfirmDeleteDialog,
    FormDialog,
    FormField,
} from '@/components/hr-config/config-dialogs';
import type { Column } from '@/components/hr-config/config-table';
import { ConfigTable, RowActions } from '@/components/hr-config/config-table';
import {
    can,
    HrConfigPage,
    useSearchFilter,
} from '@/components/hr-config/hr-config-page';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { __ } from '@/lib/i18n';
import { index as employeesIndex } from '@/routes/employees';
import { index as employmentTypesIndex } from '@/routes/employment-types';
import type { Auth } from '@/types';

type Option<TId> = { id: TId; name: string };

type EmploymentType = {
    id: string;
    employee_type_id: string;
    employment_contract_id: number;
    employee_type?: Option<string>;
    employment_contract?: Option<number>;
    employees_count: number;
};

type EmploymentTypeForm = {
    employee_type_id: string;
    employment_contract_id: string;
};

type PageProps = {
    auth: Auth;
    employmentTypes: EmploymentType[];
    employeeTypes: Option<string>[];
    employmentContracts: Option<number>[];
    filters: { search?: string | null };
};

function label(type: EmploymentType | null): string {
    if (!type) {
        return '';
    }

    return `${type.employee_type?.name ?? '?'} · ${type.employment_contract?.name ?? '?'}`;
}

export default function EmploymentTypeIndex({
    employmentTypes,
    employeeTypes,
    employmentContracts,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'employment.manage');
    const { search, setSearch } = useSearchFilter(
        employmentTypesIndex().url,
        filters.search,
    );

    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<EmploymentType | null>(null);
    const [deleting, setDeleting] = useState<EmploymentType | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const form = useForm<EmploymentTypeForm>({
        employee_type_id: '',
        employment_contract_id: '',
    });

    function openCreate(): void {
        setEditing(null);
        form.reset();
        form.clearErrors();
        setFormOpen(true);
    }

    function openEdit(type: EmploymentType): void {
        setEditing(type);
        form.setData({
            employee_type_id: type.employee_type_id,
            employment_contract_id: String(type.employment_contract_id),
        });
        form.clearErrors();
        setFormOpen(true);
    }

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => setFormOpen(false),
        };

        if (editing) {
            form.patch(
                EmploymentTypeController.update.url(editing.id),
                options,
            );
        } else {
            form.post(EmploymentTypeController.store.url(), options);
        }
    }

    function confirmDelete(): void {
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

    const columns: Column<EmploymentType>[] = [
        {
            key: 'employee_type',
            header: __('Employee Type'),
            className: 'min-w-48',
            cell: (type) => (
                <span className="font-medium">
                    {type.employee_type?.name ?? __('Unknown')}
                </span>
            ),
        },
        {
            key: 'contract',
            header: __('Employment Contract'),
            className: 'min-w-48',
            cell: (type) => (
                <Badge variant="outline">
                    {type.employment_contract?.name ?? __('Unknown')}
                </Badge>
            ),
        },
        {
            key: 'employees',
            header: __('Employees'),
            className: 'w-32',
            cell: (type) => (
                <Badge variant="secondary" className="tabular-nums">
                    {type.employees_count}
                </Badge>
            ),
        },
    ];

    return (
        <>
            <Head title={__('Employment Types')} />
            <HrConfigPage
                title={__('Employment Types')}
                description={__(
                    'Combinations of employee type and contract that can be assigned to an employee.',
                )}
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder={__('Search employee type or contract...')}
                actionLabel={mayManage ? __('Add Employment Type') : undefined}
                onAction={openCreate}
            >
                <ConfigTable
                    columns={columns}
                    rows={employmentTypes}
                    rowKey={(type) => type.id}
                    actions={
                        mayManage
                            ? (type) => (
                                  <RowActions
                                      onEdit={() => openEdit(type)}
                                      onDelete={() => setDeleting(type)}
                                      deleteBlockedReason={
                                          type.employees_count > 0
                                              ? __('Assigned to employees')
                                              : null
                                      }
                                  />
                              )
                            : undefined
                    }
                    empty={{
                        icon: Layers,
                        title: search
                            ? __('No matching employment types')
                            : __('No employment types yet'),
                        description: search
                            ? __('Try a different search term.')
                            : __(
                                  'Combine an employee type with a contract to create an employment type.',
                              ),
                        action:
                            !search && mayManage ? (
                                <Button onClick={openCreate}>
                                    <Plus />
                                    {__('Add Employment Type')}
                                </Button>
                            ) : undefined,
                    }}
                />
            </HrConfigPage>

            <FormDialog
                open={formOpen}
                onOpenChange={setFormOpen}
                title={
                    editing
                        ? __('Edit Employment Type')
                        : __('Add Employment Type')
                }
                description={__(
                    'Pick the employee type and contract this employment type combines.',
                )}
                submitLabel={editing ? __('Save Changes') : __('Create')}
                processing={form.processing}
                onSubmit={submit}
            >
                <FormField
                    id="employee_type_id"
                    label={__('Employee Type')}
                    required
                    error={form.errors.employee_type_id}
                >
                    <Select
                        value={form.data.employee_type_id}
                        onValueChange={(value) =>
                            form.setData('employee_type_id', value)
                        }
                    >
                        <SelectTrigger id="employee_type_id">
                            <SelectValue
                                placeholder={__('Select employee type')}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            {employeeTypes.map((type) => (
                                <SelectItem key={type.id} value={type.id}>
                                    {type.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
                <FormField
                    id="employment_contract_id"
                    label={__('Employment Contract')}
                    required
                    error={form.errors.employment_contract_id}
                >
                    <Select
                        value={form.data.employment_contract_id}
                        onValueChange={(value) =>
                            form.setData('employment_contract_id', value)
                        }
                    >
                        <SelectTrigger id="employment_contract_id">
                            <SelectValue placeholder={__('Select contract')} />
                        </SelectTrigger>
                        <SelectContent>
                            {employmentContracts.map((contract) => (
                                <SelectItem
                                    key={contract.id}
                                    value={String(contract.id)}
                                >
                                    {contract.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
            </FormDialog>

            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title={__('Delete Employment Type')}
                itemName={label(deleting)}
                processing={deleteProcessing}
                onConfirm={confirmDelete}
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

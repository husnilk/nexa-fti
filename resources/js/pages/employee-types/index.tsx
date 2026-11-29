import { Head, router, useForm, usePage } from '@inertiajs/react';
import { BadgeCheck, Plus } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import EmployeeTypeController from '@/actions/App/Http/Controllers/Acl/EmployeeTypeController';
import {
    ConfirmDeleteDialog,
    FormDialog,
    FormField,
} from '@/components/hr-config/config-dialogs';
import type { Column } from '@/components/hr-config/config-table';
import {
    ConfigTable,
    MutedDash,
    RowActions,
} from '@/components/hr-config/config-table';
import {
    can,
    HrConfigPage,
    useSearchFilter,
} from '@/components/hr-config/hr-config-page';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { index as employeeTypesIndex } from '@/routes/employee-types';
import { index as employeesIndex } from '@/routes/employees';
import type { Auth } from '@/types';

type EmployeeType = {
    id: string;
    name: string;
    description: string | null;
    employment_types_count: number;
};

type EmployeeTypeForm = {
    name: string;
    description: string;
};

type PageProps = {
    auth: Auth;
    employeeTypes: EmployeeType[];
    filters: { search?: string | null };
};

export default function EmployeeTypeIndex({
    employeeTypes,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'employment.manage');
    const { search, setSearch } = useSearchFilter(
        employeeTypesIndex().url,
        filters.search,
    );

    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<EmployeeType | null>(null);
    const [deleting, setDeleting] = useState<EmployeeType | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const form = useForm<EmployeeTypeForm>({ name: '', description: '' });

    function openCreate(): void {
        setEditing(null);
        form.reset();
        form.clearErrors();
        setFormOpen(true);
    }

    function openEdit(type: EmployeeType): void {
        setEditing(type);
        form.setData({
            name: type.name,
            description: type.description ?? '',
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
            form.patch(EmployeeTypeController.update.url(editing.id), options);
        } else {
            form.post(EmployeeTypeController.store.url(), options);
        }
    }

    function confirmDelete(): void {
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

    const columns: Column<EmployeeType>[] = [
        {
            key: 'name',
            header: __('Name'),
            className: 'min-w-48',
            cell: (type) => <span className="font-medium">{type.name}</span>,
        },
        {
            key: 'description',
            header: __('Description'),
            className: 'min-w-64',
            cell: (type) =>
                type.description ? (
                    <span className="line-clamp-2 text-muted-foreground">
                        {type.description}
                    </span>
                ) : (
                    <MutedDash />
                ),
        },
        {
            key: 'usage',
            header: __('Employment Types'),
            className: 'w-40',
            cell: (type) => (
                <Badge variant="secondary" className="tabular-nums">
                    {type.employment_types_count}
                </Badge>
            ),
        },
    ];

    return (
        <>
            <Head title={__('Employee Types')} />
            <HrConfigPage
                title={__('Employee Types')}
                description={__(
                    'Categories of employees, such as lecturers or administrative staff.',
                )}
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder={__('Search name or description...')}
                actionLabel={mayManage ? __('Add Employee Type') : undefined}
                onAction={openCreate}
            >
                <ConfigTable
                    columns={columns}
                    rows={employeeTypes}
                    rowKey={(type) => type.id}
                    actions={
                        mayManage
                            ? (type) => (
                                  <RowActions
                                      onEdit={() => openEdit(type)}
                                      onDelete={() => setDeleting(type)}
                                      deleteBlockedReason={
                                          type.employment_types_count > 0
                                              ? __('In use by employment types')
                                              : null
                                      }
                                  />
                              )
                            : undefined
                    }
                    empty={{
                        icon: BadgeCheck,
                        title: search
                            ? __('No matching employee types')
                            : __('No employee types yet'),
                        description: search
                            ? __('Try a different search term.')
                            : __(
                                  'Add the first employee type to start classifying employees.',
                              ),
                        action:
                            !search && mayManage ? (
                                <Button onClick={openCreate}>
                                    <Plus />
                                    {__('Add Employee Type')}
                                </Button>
                            ) : undefined,
                    }}
                />
            </HrConfigPage>

            <FormDialog
                open={formOpen}
                onOpenChange={setFormOpen}
                title={
                    editing ? __('Edit Employee Type') : __('Add Employee Type')
                }
                description={
                    editing
                        ? __('Update the details of this employee type.')
                        : __('Create a new category of employees.')
                }
                submitLabel={editing ? __('Save Changes') : __('Create')}
                processing={form.processing}
                onSubmit={submit}
            >
                <FormField
                    id="name"
                    label={__('Name')}
                    required
                    error={form.errors.name}
                >
                    <Input
                        id="name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        placeholder={__('e.g. Lecturer')}
                        autoFocus
                    />
                </FormField>
                <FormField
                    id="description"
                    label={__('Description')}
                    error={form.errors.description}
                >
                    <Textarea
                        id="description"
                        rows={3}
                        value={form.data.description}
                        onChange={(e) =>
                            form.setData('description', e.target.value)
                        }
                        placeholder={__('Optional notes about this type')}
                    />
                </FormField>
            </FormDialog>

            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title={__('Delete Employee Type')}
                itemName={deleting?.name ?? ''}
                processing={deleteProcessing}
                onConfirm={confirmDelete}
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

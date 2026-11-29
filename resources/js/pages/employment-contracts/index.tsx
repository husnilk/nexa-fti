import { Head, router, useForm, usePage } from '@inertiajs/react';
import { FileSignature, Plus } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import EmploymentContractController from '@/actions/App/Http/Controllers/Acl/EmploymentContractController';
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
import { index as employeesIndex } from '@/routes/employees';
import { index as employmentContractsIndex } from '@/routes/employment-contracts';
import type { Auth } from '@/types';

type EmploymentContract = {
    id: number;
    name: string;
    description: string | null;
    employment_types_count: number;
};

type EmploymentContractForm = {
    id: string;
    name: string;
    description: string;
};

type PageProps = {
    auth: Auth;
    employmentContracts: EmploymentContract[];
    filters: { search?: string | null };
};

export default function EmploymentContractIndex({
    employmentContracts,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'employment.manage');
    const { search, setSearch } = useSearchFilter(
        employmentContractsIndex().url,
        filters.search,
    );

    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<EmploymentContract | null>(null);
    const [deleting, setDeleting] = useState<EmploymentContract | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const form = useForm<EmploymentContractForm>({
        id: '',
        name: '',
        description: '',
    });

    function openCreate(): void {
        setEditing(null);
        form.reset();
        form.clearErrors();
        setFormOpen(true);
    }

    function openEdit(contract: EmploymentContract): void {
        setEditing(contract);
        form.setData({
            id: String(contract.id),
            name: contract.name,
            description: contract.description ?? '',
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
                EmploymentContractController.update.url(editing.id),
                options,
            );
        } else {
            form.post(EmploymentContractController.store.url(), options);
        }
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(EmploymentContractController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setDeleteProcessing(true),
            onFinish: () => {
                setDeleteProcessing(false);
                setDeleting(null);
            },
        });
    }

    const columns: Column<EmploymentContract>[] = [
        {
            key: 'id',
            header: __('Code'),
            className: 'w-24',
            cell: (contract) => (
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {contract.id}
                </span>
            ),
        },
        {
            key: 'name',
            header: __('Name'),
            className: 'min-w-48',
            cell: (contract) => (
                <span className="font-medium">{contract.name}</span>
            ),
        },
        {
            key: 'description',
            header: __('Description'),
            className: 'min-w-64',
            cell: (contract) =>
                contract.description ? (
                    <span className="line-clamp-2 text-muted-foreground">
                        {contract.description}
                    </span>
                ) : (
                    <MutedDash />
                ),
        },
        {
            key: 'usage',
            header: __('Employment Types'),
            className: 'w-40',
            cell: (contract) => (
                <Badge variant="secondary" className="tabular-nums">
                    {contract.employment_types_count}
                </Badge>
            ),
        },
    ];

    return (
        <>
            <Head title={__('Employment Contracts')} />
            <HrConfigPage
                title={__('Employment Contracts')}
                description={__(
                    'Contract statuses an employee can hold, such as civil servant or contract staff.',
                )}
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder={__('Search name or description...')}
                actionLabel={
                    mayManage ? __('Add Employment Contract') : undefined
                }
                onAction={openCreate}
            >
                <ConfigTable
                    columns={columns}
                    rows={employmentContracts}
                    rowKey={(contract) => contract.id}
                    actions={
                        mayManage
                            ? (contract) => (
                                  <RowActions
                                      onEdit={() => openEdit(contract)}
                                      onDelete={() => setDeleting(contract)}
                                      deleteBlockedReason={
                                          contract.employment_types_count > 0
                                              ? __('In use by employment types')
                                              : null
                                      }
                                  />
                              )
                            : undefined
                    }
                    empty={{
                        icon: FileSignature,
                        title: search
                            ? __('No matching employment contracts')
                            : __('No employment contracts yet'),
                        description: search
                            ? __('Try a different search term.')
                            : __(
                                  'Add the contract statuses used by the faculty.',
                              ),
                        action:
                            !search && mayManage ? (
                                <Button onClick={openCreate}>
                                    <Plus />
                                    {__('Add Employment Contract')}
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
                        ? __('Edit Employment Contract')
                        : __('Add Employment Contract')
                }
                description={
                    editing
                        ? __('Update the details of this contract status.')
                        : __('Create a new contract status.')
                }
                submitLabel={editing ? __('Save Changes') : __('Create')}
                processing={form.processing}
                onSubmit={submit}
            >
                <div className="grid gap-5 sm:grid-cols-[8rem_1fr]">
                    <FormField
                        id="id"
                        label={__('Code')}
                        required
                        error={form.errors.id}
                    >
                        <Input
                            id="id"
                            type="number"
                            min={1}
                            inputMode="numeric"
                            value={form.data.id}
                            onChange={(e) => form.setData('id', e.target.value)}
                            placeholder="1"
                            autoFocus
                        />
                    </FormField>
                    <FormField
                        id="name"
                        label={__('Name')}
                        required
                        error={form.errors.name}
                    >
                        <Input
                            id="name"
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            placeholder={__('e.g. Civil Servant')}
                        />
                    </FormField>
                </div>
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
                        placeholder={__('Optional notes about this contract')}
                    />
                </FormField>
            </FormDialog>

            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title={__('Delete Employment Contract')}
                itemName={deleting?.name ?? ''}
                processing={deleteProcessing}
                onConfirm={confirmDelete}
            />
        </>
    );
}

EmploymentContractIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Employees'), href: employeesIndex() },
        { title: __('Employment Contracts'), href: employmentContractsIndex() },
    ],
};

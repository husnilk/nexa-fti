import { Head, router, usePage } from '@inertiajs/react';
import { CircleOff, FileSignature, Layers, Plus } from 'lucide-react';
import { useState } from 'react';
import EmploymentContractController from '@/actions/App/Http/Controllers/Acl/EmploymentContractController';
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
import { index as employeesIndex } from '@/routes/employees';
import { index as employmentContractsIndex } from '@/routes/employment-contracts';
import type { Auth } from '@/types';
import type { EmploymentContractRow } from '@/types/hr';
import { EmploymentContractFormModal } from './components/employment-contract-form-modal';

type PageProps = {
    auth: Auth;
    employmentContracts: EmploymentContractRow[];
};

export default function EmploymentContractIndex({
    employmentContracts,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'employment.manage');

    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EmploymentContractRow | null>(null);
    const [deleting, setDeleting] = useState<EmploymentContractRow | null>(
        null,
    );
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const term = search.trim().toLowerCase();
    const visible = employmentContracts.filter(
        (contract) =>
            String(contract.id).includes(term) ||
            contract.name.toLowerCase().includes(term) ||
            (contract.description ?? '').toLowerCase().includes(term),
    );
    const linkCount = employmentContracts.reduce(
        (sum, contract) => sum + contract.employment_types_count,
        0,
    );
    const unusedCount = employmentContracts.filter(
        (contract) => contract.employment_types_count === 0,
    ).length;
    const columnCount = mayManage ? 5 : 4;

    function openForm(contract: EmploymentContractRow | null): void {
        setEditing(contract);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyContract(): void {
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

    return (
        <>
            <Head title={__('Employment Contracts')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Employment Contracts')}
                    description={__(
                        'Contract statuses an employee can hold, such as civil servant or contract staff.',
                    )}
                    actions={
                        <>
                            <HrConfigurationMenu current="employment-contracts" />
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Employment Contract')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Employment Contracts')}
                        icon={<FileSignature className="size-5" />}
                        value={employmentContracts.length}
                    />
                    <Stat
                        label={__('Employment Types')}
                        icon={<Layers className="size-5" />}
                        value={linkCount}
                        hint={__('Across all contracts')}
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
                                'Search code, name or description...',
                            )}
                        />
                    }
                    footer={
                        visible.length > 0 &&
                        __('Showing :count of :total employment contracts', {
                            count: visible.length,
                            total: employmentContracts.length,
                        })
                    }
                >
                    <table className="w-full min-w-[640px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="w-24 px-6 py-3">{__('Code')}</th>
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
                                        {employmentContracts.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <FileSignature className="size-6" />
                                                }
                                                title={__(
                                                    'No employment contracts yet',
                                                )}
                                                description={__(
                                                    'Add the contract statuses used by the faculty.',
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
                                                                'Add Employment Contract',
                                                            )}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <FileSignature className="size-6" />
                                                }
                                                title={__(
                                                    'No employment contracts match your search',
                                                )}
                                            />
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                visible.map((contract) => (
                                    <tr
                                        key={contract.id}
                                        onClick={
                                            mayManage
                                                ? () => openForm(contract)
                                                : undefined
                                        }
                                        className={
                                            mayManage ? tableRowClass : ''
                                        }
                                    >
                                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground tabular-nums">
                                            {contract.id}
                                        </td>
                                        <td className="px-6 py-4 font-medium text-foreground">
                                            {contract.name}
                                        </td>
                                        <td className="px-6 py-4 text-muted-foreground">
                                            <span className="line-clamp-2">
                                                {contract.description || '—'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {contract.employment_types_count}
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
                                                        openForm(contract)
                                                    }
                                                    onDelete={() =>
                                                        setDeleting(contract)
                                                    }
                                                    deleteBlockedReason={
                                                        contract.employment_types_count >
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

            <EmploymentContractFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                contract={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Employment Contract')}
                description={__(
                    'Delete the employment contract ":name"? This cannot be undone.',
                    { name: deleting?.name ?? '' },
                )}
                processing={deleteProcessing}
                onCancel={() => setDeleting(null)}
                onConfirm={destroyContract}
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

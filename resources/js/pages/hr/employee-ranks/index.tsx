import { Head, router, usePage } from '@inertiajs/react';
import { Award, CircleOff, History, Plus } from 'lucide-react';
import { useState } from 'react';
import EmployeeRankController from '@/actions/App/Http/Controllers/Hr/EmployeeRankController';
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
import { index as employeeRanksIndex } from '@/routes/employee-ranks';
import { index as employeesIndex } from '@/routes/employees';
import type { Auth } from '@/types';
import type { EmployeeRankRow } from '@/types/hr';
import { EmployeeRankFormModal } from './components/employee-rank-form-modal';

type PageProps = {
    auth: Auth;
    ranks: EmployeeRankRow[];
};

export default function EmployeeRankIndex({ ranks }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'hr.manage');

    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EmployeeRankRow | null>(null);
    const [deleting, setDeleting] = useState<EmployeeRankRow | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const term = search.trim().toLowerCase();
    const visible = ranks.filter(
        (rank) =>
            rank.code.toLowerCase().includes(term) ||
            rank.name.toLowerCase().includes(term),
    );
    const recordCount = ranks.reduce(
        (sum, rank) => sum + rank.histories_count,
        0,
    );
    const unusedCount = ranks.filter(
        (rank) => rank.histories_count === 0,
    ).length;
    const nextOrder =
        ranks.reduce((max, rank) => Math.max(max, rank.order), 0) + 1;
    const columnCount = mayManage ? 6 : 5;

    function openForm(rank: EmployeeRankRow | null): void {
        setEditing(rank);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyRank(): void {
        if (!deleting) {
            return;
        }

        router.delete(EmployeeRankController.destroy.url(deleting.id), {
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
            <Head title={__('Employee Ranks')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Employee Ranks')}
                    description={__(
                        'Civil service ranks and grades (e.g. III/a Penata Muda), ordered from lowest to highest.',
                    )}
                    actions={
                        <>
                            <HrConfigurationMenu current="employee-ranks" />
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Employee Rank')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Employee Ranks')}
                        icon={<Award className="size-5" />}
                        value={ranks.length}
                    />
                    <Stat
                        label={__('Rank Records')}
                        icon={<History className="size-5" />}
                        value={recordCount}
                        hint={__('In employee rank histories')}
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
                            placeholder={__('Search code or name...')}
                        />
                    }
                    footer={
                        visible.length > 0 &&
                        __('Showing :count of :total employee ranks', {
                            count: visible.length,
                            total: ranks.length,
                        })
                    }
                >
                    <table className="w-full min-w-[720px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="w-20 px-6 py-3">
                                    {__('Order')}
                                </th>
                                <th className="w-28 px-6 py-3">{__('Code')}</th>
                                <th className="px-6 py-3">{__('Name')}</th>
                                <th className="px-6 py-3">
                                    {__('Description')}
                                </th>
                                <th className="w-32 px-6 py-3 text-right">
                                    {__('Records')}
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
                                        {ranks.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <Award className="size-6" />
                                                }
                                                title={__(
                                                    'No employee ranks yet',
                                                )}
                                                description={__(
                                                    'Add the rank ladder used for employee rank histories.',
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
                                                                'Add Employee Rank',
                                                            )}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <Award className="size-6" />
                                                }
                                                title={__(
                                                    'No employee ranks match your search',
                                                )}
                                            />
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                visible.map((rank) => (
                                    <tr
                                        key={rank.id}
                                        onClick={
                                            mayManage
                                                ? () => openForm(rank)
                                                : undefined
                                        }
                                        className={
                                            mayManage ? tableRowClass : ''
                                        }
                                    >
                                        <td className="px-6 py-4 text-muted-foreground tabular-nums">
                                            {rank.order}
                                        </td>
                                        <td className="px-6 py-4">
                                            <Badge
                                                variant="outline"
                                                className="font-mono"
                                            >
                                                {rank.code}
                                            </Badge>
                                        </td>
                                        <td className="px-6 py-4 font-medium text-foreground">
                                            {rank.name}
                                        </td>
                                        <td className="px-6 py-4 text-muted-foreground">
                                            <span className="line-clamp-2">
                                                {rank.description || '—'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {rank.histories_count}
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
                                                        openForm(rank)
                                                    }
                                                    onDelete={() =>
                                                        setDeleting(rank)
                                                    }
                                                    deleteBlockedReason={
                                                        rank.histories_count > 0
                                                            ? __(
                                                                  'Recorded in employee rank histories',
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

            <EmployeeRankFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                rank={editing}
                nextOrder={nextOrder}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Employee Rank')}
                description={__(
                    'Delete the employee rank ":name"? This cannot be undone.',
                    {
                        name: deleting
                            ? `${deleting.code} — ${deleting.name}`
                            : '',
                    },
                )}
                processing={deleteProcessing}
                onCancel={() => setDeleting(null)}
                onConfirm={destroyRank}
            />
        </>
    );
}

EmployeeRankIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Employees'), href: employeesIndex() },
        { title: __('Employee Ranks'), href: employeeRanksIndex() },
    ],
};

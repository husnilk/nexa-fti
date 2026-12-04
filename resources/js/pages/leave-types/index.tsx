import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ClipboardList,
    FileText,
    Paperclip,
    Plus,
} from 'lucide-react';
import { useState } from 'react';
import LeaveTypeController from '@/actions/App/Http/Controllers/Hr/LeaveTypeController';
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
import { MasterDataRowActions } from '@/pages/employees/components/master-data-row-actions';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as leaveRequestsIndex } from '@/routes/leave-requests';
import { index as leaveTypesIndex } from '@/routes/leave-types';
import type { Auth, LeaveType } from '@/types';
import { LeaveTypeFormModal } from './components/leave-type-form-modal';

type PageProps = {
    auth: Auth;
    leaveTypes: LeaveType[];
};

/** How many leave requests and balances use a leave type. */
function formatQuota(count: number, unit: LeaveType['unit_quota']): string {
    return unit === 'MONTHS'
        ? __(':count months', { count })
        : __(':count days', { count });
}

function usageOf(type: LeaveType): number {
    return (type.leave_requests_count ?? 0) + (type.leave_balances_count ?? 0);
}

export default function LeaveTypeIndex({ leaveTypes }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'leave.manage');

    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<LeaveType | null>(null);
    const [deleting, setDeleting] = useState<LeaveType | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const term = search.trim().toLowerCase();
    const visible = leaveTypes.filter(
        (type) =>
            type.code.toLowerCase().includes(term) ||
            type.name.toLowerCase().includes(term),
    );
    const requestCount = leaveTypes.reduce(
        (sum, type) => sum + (type.leave_requests_count ?? 0),
        0,
    );
    const attachmentCount = leaveTypes.filter(
        (type) => type.requires_attachment,
    ).length;
    const columnCount = mayManage ? 6 : 5;

    function openForm(type: LeaveType | null): void {
        setEditing(type);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyType(): void {
        if (!deleting) {
            return;
        }

        router.delete(LeaveTypeController.destroy.url(deleting.id), {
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
            <Head title={__('Leave Types')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Leave Types')}
                    description={__(
                        'Manage different types of leave and their default quotas.',
                    )}
                    actions={
                        mayManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Leave Type')}
                            </Button>
                        )
                    }
                >
                    <Link
                        href={leaveRequestsIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Leave Requests')}
                    </Link>
                </PageHeader>

                <StatGroup>
                    <Stat
                        label={__('Leave Types')}
                        icon={<ClipboardList className="size-5" />}
                        value={leaveTypes.length}
                    />
                    <Stat
                        label={__('Leave Requests')}
                        icon={<FileText className="size-5" />}
                        value={requestCount}
                        hint={__('Across all leave types')}
                    />
                    <Stat
                        label={__('Need Attachment')}
                        icon={<Paperclip className="size-5" />}
                        value={attachmentCount}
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
                        __('Showing :count of :total leave types', {
                            count: visible.length,
                            total: leaveTypes.length,
                        })
                    }
                >
                    <table className="w-full min-w-[760px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="w-28 px-6 py-3">{__('Code')}</th>
                                <th className="px-6 py-3">{__('Name')}</th>
                                <th className="w-44 px-6 py-3 text-right">
                                    {__('Quota')}
                                </th>
                                <th className="w-40 px-6 py-3">
                                    {__('Attachment')}
                                </th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('Requests')}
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
                                        {leaveTypes.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <ClipboardList className="size-6" />
                                                }
                                                title={__('No leave types yet')}
                                                description={__(
                                                    'Add the kinds of leave employees can request.',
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
                                                                'Add Leave Type',
                                                            )}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <ClipboardList className="size-6" />
                                                }
                                                title={__(
                                                    'No leave types match your search',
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
                                        <td className="px-6 py-4">
                                            <Badge
                                                variant="outline"
                                                className="font-mono"
                                            >
                                                {type.code}
                                            </Badge>
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="font-medium text-foreground">
                                                {type.name}
                                            </p>
                                            {type.description && (
                                                <p className="line-clamp-1 text-xs text-muted-foreground">
                                                    {type.description}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right text-foreground tabular-nums">
                                            {formatQuota(
                                                type.default_quota,
                                                type.unit_quota,
                                            )}
                                            {type.max_quota >
                                                type.default_quota && (
                                                <p className="text-xs text-muted-foreground">
                                                    {__('max :quota', {
                                                        quota: formatQuota(
                                                            type.max_quota,
                                                            type.unit_quota,
                                                        ),
                                                    })}
                                                </p>
                                            )}
                                            {type.rollover_quota > 0 && (
                                                <p className="text-xs text-muted-foreground">
                                                    {__('rollover :quota', {
                                                        quota: formatQuota(
                                                            type.rollover_quota,
                                                            type.unit_quota,
                                                        ),
                                                    })}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            {type.requires_attachment ? (
                                                <Badge
                                                    variant="outline"
                                                    className="gap-1.5 font-medium"
                                                >
                                                    <Paperclip className="size-3" />
                                                    {__('Required')}
                                                </Badge>
                                            ) : (
                                                <span className="text-muted-foreground">
                                                    {__('Not Required')}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {type.leave_requests_count ?? 0}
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
                                                        usageOf(type) > 0
                                                            ? __(
                                                                  'Used by leave requests or balances',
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

            <LeaveTypeFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                leaveType={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Leave Type')}
                description={__(
                    'Are you sure you want to delete ":name"? This action cannot be undone.',
                    { name: deleting?.name ?? '' },
                )}
                processing={deleteProcessing}
                onCancel={() => setDeleting(null)}
                onConfirm={destroyType}
            />
        </>
    );
}

LeaveTypeIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Leave Requests'), href: leaveRequestsIndex() },
        { title: __('Leave Types'), href: leaveTypesIndex() },
    ],
};

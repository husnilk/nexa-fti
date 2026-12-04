import { Head, router } from '@inertiajs/react';
import {
    CircleCheck,
    CircleX,
    Clock,
    DoorOpen,
    Eye,
    MoreHorizontal,
    PackageCheck,
    Pencil,
    Plus,
    Trash2,
    Undo2,
    User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import EquipmentDistributionController from '@/actions/App/Http/Controllers/EquipmentDistributionController';
import type { Paginated } from '@/components/management-ui';
import {
    EmptyState,
    PageHeader,
    PaginationFooter,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useDebounce } from '@/hooks/use-debounce';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    DistributionStatusBadge,
    distributionStatusLabels,
    equipmentTitle,
} from '@/pages/equipment/usages/components/equipment-flow-utils';
import {
    index as equipmentDistributionsIndex,
    show as equipmentDistributionShow,
} from '@/routes/equipment-distributions';
import type {
    EquipmentDistributionOptions,
    EquipmentDistributionRecord,
    EquipmentDistributionStatus,
} from '@/types';
import type { DistributionAction } from './components/distribution-actions';
import {
    DistributionActionDialogs,
    recipientName,
} from './components/distribution-actions';
import { DistributionFormModal } from './components/distribution-form-modal';

type PageProps = {
    distributions: Paginated<EquipmentDistributionRecord>;
    summary: {
        pending: number;
        accepted: number;
        returned: number;
        rejected: number;
    };
    /** Present for equipment managers, who may distribute. */
    options: EquipmentDistributionOptions | null;
    canManage: boolean;
    statuses: EquipmentDistributionStatus[];
    perPageOptions: number[];
    filters: { search: string; status: string; per_page: number };
};

export default function EquipmentDistributionsIndex({
    distributions,
    summary,
    options,
    canManage,
    statuses,
    perPageOptions,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EquipmentDistributionRecord | null>(
        null,
    );
    const [acting, setActing] = useState<{
        distribution: EquipmentDistributionRecord;
        action: DistributionAction;
    } | null>(null);
    const [deleting, setDeleting] =
        useState<EquipmentDistributionRecord | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            equipmentDistributionsIndex(),
            {
                search: next.search || undefined,
                status:
                    next.status && next.status !== 'all'
                        ? next.status
                        : undefined,
                per_page: next.per_page,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }

    useEffect(() => {
        if (debouncedSearch !== currentSearch) {
            applyFilters({ search: debouncedSearch });
        }
        // applyFilters reads the current props; only the search drives this.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentSearch, debouncedSearch]);

    function openForm(distribution: EquipmentDistributionRecord | null): void {
        setEditing(distribution);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(
            EquipmentDistributionController.destroy.url(deleting.id),
            {
                preserveScroll: true,
                onStart: () => setIsDeleting(true),
                onFinish: () => {
                    setIsDeleting(false);
                    setDeleting(null);
                },
            },
        );
    }

    const isFiltered = currentSearch !== '' || status !== 'all';
    const mayDistribute = canManage && options !== null;

    return (
        <>
            <Head title={__('Equipment Distributions')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Equipment Distributions')}
                    description={
                        canManage
                            ? __(
                                  'Equipment handed to employees and rooms, and whether it was accepted.',
                              )
                            : __(
                                  'Equipment handed to you or to rooms you are responsible for.',
                              )
                    }
                    icon={<PackageCheck />}
                    actions={
                        mayDistribute && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Distribute Equipment')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Pending')}
                        icon={<Clock className="size-5" />}
                        value={summary.pending}
                        hint={__('Waiting for the recipient')}
                    />
                    <Stat
                        label={__('Accepted')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.accepted}
                        hint={__('Currently held')}
                    />
                    <Stat
                        label={__('Returned')}
                        icon={<Undo2 className="size-5" />}
                        value={summary.returned}
                    />
                    <Stat
                        label={__('Rejected')}
                        icon={<CircleX className="size-5" />}
                        value={summary.rejected}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search equipment, employee or room...',
                                )}
                            />
                            <Select
                                value={status}
                                onValueChange={(value) =>
                                    applyFilters({ status: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-44 bg-background"
                                    aria-label={__('Status')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Statuses')}
                                    </SelectItem>
                                    {statuses.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {__(
                                                distributionStatusLabels[
                                                    option
                                                ],
                                            )}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={distributions}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[860px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Equipment')}</th>
                                <th className="px-6 py-3">{__('Recipient')}</th>
                                <th className="px-6 py-3">
                                    {__('Assigned Date')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Returned Date')}
                                </th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {distributions.data.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <PackageCheck className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No distributions match the filters',
                                                      )
                                                    : __(
                                                          'No equipment distributed yet',
                                                      )
                                            }
                                            description={
                                                isFiltered
                                                    ? undefined
                                                    : canManage
                                                      ? __(
                                                            'Hand equipment to an employee or a room to start tracking who holds it.',
                                                        )
                                                      : __(
                                                            'Equipment handed to you appears here for you to accept.',
                                                        )
                                            }
                                            action={
                                                mayDistribute &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__(
                                                            'Distribute Equipment',
                                                        )}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                distributions.data.map((distribution) => (
                                    <tr
                                        key={distribution.id}
                                        onClick={() =>
                                            router.visit(
                                                equipmentDistributionShow.url(
                                                    distribution.id,
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <p className="font-medium text-foreground">
                                                {equipmentTitle(
                                                    distribution.equipment,
                                                )}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {
                                                    distribution.equipment
                                                        ?.equipment_number
                                                }
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2.5">
                                                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                                    {distribution.room_id ? (
                                                        <DoorOpen className="size-4" />
                                                    ) : (
                                                        <User className="size-4" />
                                                    )}
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="truncate text-foreground">
                                                        {recipientName(
                                                            distribution,
                                                        )}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {distribution.room_id
                                                            ? (distribution.room
                                                                  ?.responsible_employee
                                                                  ?.name ??
                                                              __('Room'))
                                                            : __('Employee')}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-foreground tabular-nums">
                                            {formatAttendanceDate(
                                                distribution.assigned_date,
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {distribution.returned_date
                                                ? formatAttendanceDate(
                                                      distribution.returned_date,
                                                  )
                                                : '—'}
                                        </td>
                                        <td className="px-6 py-4">
                                            <DistributionStatusBadge
                                                status={distribution.status}
                                            />
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="flex items-center justify-end gap-1">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        asChild
                                                    >
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label={__(
                                                                'Actions',
                                                            )}
                                                            className="size-8 cursor-pointer text-muted-foreground"
                                                        >
                                                            <MoreHorizontal className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="w-48"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                router.visit(
                                                                    equipmentDistributionShow.url(
                                                                        distribution.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        {distribution.can
                                                            .edit && (
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    openForm(
                                                                        distribution,
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Pencil className="size-4" />
                                                                {__('Edit')}
                                                            </DropdownMenuItem>
                                                        )}
                                                        {distribution.can
                                                            .respond && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setActing(
                                                                            {
                                                                                distribution,
                                                                                action: 'accept',
                                                                            },
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <CircleCheck className="size-4" />
                                                                    {__(
                                                                        'Accept',
                                                                    )}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setActing(
                                                                            {
                                                                                distribution,
                                                                                action: 'reject',
                                                                            },
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <CircleX className="size-4" />
                                                                    {__(
                                                                        'Reject',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                        {distribution.can
                                                            .return && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setActing(
                                                                            {
                                                                                distribution,
                                                                                action: 'return',
                                                                            },
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <Undo2 className="size-4" />
                                                                    {__(
                                                                        'Record Return',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                        {distribution.can
                                                            .delete && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setDeleting(
                                                                            distribution,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer text-destructive focus:text-destructive"
                                                                >
                                                                    <Trash2 className="size-4" />
                                                                    {__(
                                                                        'Delete',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            {options && (
                <DistributionFormModal
                    key={formKey}
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    distribution={editing}
                    options={options}
                />
            )}

            <DistributionActionDialogs
                pending={acting}
                onClose={() => setActing(null)}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Distribution')}
                description={__(
                    'Delete the distribution of :equipment to :recipient? This cannot be undone.',
                    {
                        equipment: equipmentTitle(deleting?.equipment),
                        recipient: recipientName(deleting),
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

EquipmentDistributionsIndex.layout = {
    breadcrumbs: [
        {
            title: __('Equipment Distributions'),
            href: equipmentDistributionsIndex(),
        },
    ],
};

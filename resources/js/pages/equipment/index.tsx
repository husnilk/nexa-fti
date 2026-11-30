import { Head, router, usePage } from '@inertiajs/react';
import {
    CircleCheck,
    Eye,
    Hand,
    MonitorSmartphone,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
    Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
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
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as equipmentIndex,
    show as equipmentShow,
} from '@/routes/equipment';
import type {
    Auth,
    Equipment,
    EquipmentCategory,
    EquipmentCondition,
    EquipmentModelOption,
    EquipmentStatus,
} from '@/types';
import { EquipmentFormModal } from './components/equipment-form-modal';
import {
    EquipmentConditionBadge,
    equipmentConditionLabels,
    EquipmentStatusBadge,
    equipmentStatusLabels,
    modelLabel,
} from './components/equipment-utils';

type PageProps = {
    auth: Auth;
    equipment: Paginated<Equipment>;
    summary: {
        total: number;
        available: number;
        in_use: number;
        maintenance: number;
        disposed: number;
    };
    equipmentModels: EquipmentModelOption[];
    categories: Pick<EquipmentCategory, 'id' | 'name'>[];
    statuses: EquipmentStatus[];
    conditions: EquipmentCondition[];
    perPageOptions: number[];
    filters: {
        search: string;
        status: string;
        condition: string;
        category: string;
        per_page: number;
    };
};

export default function EquipmentIndex({
    equipment,
    summary,
    equipmentModels,
    categories,
    statuses,
    conditions,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'equipment.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';
    const condition = filters.condition || 'all';
    const category = filters.category || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Equipment | null>(null);
    const [deleting, setDeleting] = useState<Equipment | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };
        const chosen = (value: string) =>
            value && value !== 'all' ? value : undefined;

        router.get(
            equipmentIndex(),
            {
                search: next.search || undefined,
                status: chosen(next.status),
                condition: chosen(next.condition),
                category: chosen(next.category),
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

    function openForm(unit: Equipment | null): void {
        setEditing(unit);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(EquipmentController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered =
        currentSearch !== '' ||
        status !== 'all' ||
        condition !== 'all' ||
        category !== 'all';

    return (
        <>
            <Head title={__('Equipment List')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Equipment List')}
                    description={__(
                        'Every equipment unit the faculty owns, with its condition and where it stands now.',
                    )}
                    icon={<MonitorSmartphone />}
                    actions={
                        mayManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Equipment')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Units')}
                        icon={<MonitorSmartphone className="size-5" />}
                        value={summary.total}
                        hint={
                            summary.disposed > 0
                                ? __(':count disposed', {
                                      count: summary.disposed,
                                  })
                                : undefined
                        }
                    />
                    <Stat
                        label={__('Available')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.available}
                    />
                    <Stat
                        label={__('In Use')}
                        icon={<Hand className="size-5" />}
                        value={summary.in_use}
                    />
                    <Stat
                        label={__('Under Maintenance')}
                        icon={<Wrench className="size-5" />}
                        value={summary.maintenance}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search number, serial or model...',
                                )}
                            />
                            <div className="flex flex-wrap items-center gap-2">
                                <Select
                                    value={category}
                                    onValueChange={(value) =>
                                        applyFilters({ category: value })
                                    }
                                >
                                    <SelectTrigger
                                        className="w-44 bg-background"
                                        aria-label={__('Category')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Categories')}
                                        </SelectItem>
                                        {categories.map((option) => (
                                            <SelectItem
                                                key={option.id}
                                                value={option.id}
                                            >
                                                {option.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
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
                                            <SelectItem
                                                key={option}
                                                value={option}
                                            >
                                                {__(
                                                    equipmentStatusLabels[
                                                        option
                                                    ],
                                                )}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select
                                    value={condition}
                                    onValueChange={(value) =>
                                        applyFilters({ condition: value })
                                    }
                                >
                                    <SelectTrigger
                                        className="w-40 bg-background"
                                        aria-label={__('Condition')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Conditions')}
                                        </SelectItem>
                                        {conditions.map((option) => (
                                            <SelectItem
                                                key={option}
                                                value={option}
                                            >
                                                {__(
                                                    equipmentConditionLabels[
                                                        option
                                                    ],
                                                )}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={equipment}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[900px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Equipment')}</th>
                                <th className="px-6 py-3">{__('Category')}</th>
                                <th className="px-6 py-3">
                                    {__('Serial Number')}
                                </th>
                                <th className="px-6 py-3">{__('Condition')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {equipment.data.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <MonitorSmartphone className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No equipment matches the filters',
                                                      )
                                                    : __('No equipment found.')
                                            }
                                            action={
                                                mayManage &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Equipment')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                equipment.data.map((unit) => (
                                    <tr
                                        key={unit.id}
                                        onClick={() =>
                                            router.visit(
                                                equipmentShow.url(unit.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-3">
                                            <p className="font-medium text-foreground">
                                                {modelLabel(
                                                    unit.equipment_model,
                                                )}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {unit.equipment_number}
                                            </p>
                                        </td>
                                        <td className="px-6 py-3 text-muted-foreground">
                                            {unit.equipment_model
                                                ?.equipment_category?.name ??
                                                '—'}
                                        </td>
                                        <td className="px-6 py-3 font-mono text-xs text-muted-foreground">
                                            {unit.serial_number || '—'}
                                        </td>
                                        <td className="px-6 py-3">
                                            <EquipmentConditionBadge
                                                condition={unit.condition}
                                            />
                                        </td>
                                        <td className="px-6 py-3">
                                            <EquipmentStatusBadge
                                                status={unit.status}
                                            />
                                        </td>
                                        <td
                                            className="px-6 py-3"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="flex items-center justify-end">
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
                                                        className="w-44"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                router.visit(
                                                                    equipmentShow.url(
                                                                        unit.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        {mayManage && (
                                                            <>
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        openForm(
                                                                            unit,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <Pencil className="size-4" />
                                                                    {__('Edit')}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setDeleting(
                                                                            unit,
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

            <EquipmentFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                equipment={editing}
                equipmentModels={equipmentModels}
                statuses={statuses}
                conditions={conditions}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Equipment')}
                description={__(
                    'Delete equipment ":number"? Units that have distribution, loan or maintenance records cannot be deleted.',
                    { number: deleting?.equipment_number ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

EquipmentIndex.layout = {
    breadcrumbs: [
        { title: __('Equipment'), href: '#' },
        { title: __('Equipment List'), href: equipmentIndex() },
    ],
};

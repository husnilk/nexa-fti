import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Boxes,
    Eye,
    MonitorSmartphone,
    MoreHorizontal,
    PackageOpen,
    Pencil,
    Plus,
    Tags,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import EquipmentModelController from '@/actions/App/Http/Controllers/EquipmentModelController';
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
import { index as categoryIndex } from '@/routes/equipment-categories';
import {
    index as modelIndex,
    show as modelShow,
} from '@/routes/equipment-models';
import type { Auth, EquipmentCategory, EquipmentModel } from '@/types';
import { EquipmentModelFormModal } from '../components/equipment-model-form-modal';

type PageProps = {
    auth: Auth;
    equipmentModels: Paginated<EquipmentModel>;
    summary: {
        total: number;
        categories: number;
        units: number;
        without_units: number;
    };
    categories: Pick<EquipmentCategory, 'id' | 'name'>[];
    perPageOptions: number[];
    filters: {
        search: string;
        category: string;
        per_page: number;
    };
};

export default function EquipmentModelIndex({
    equipmentModels,
    summary,
    categories,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'equipment.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const category = filters.category || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EquipmentModel | null>(null);
    const [deleting, setDeleting] = useState<EquipmentModel | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            modelIndex(),
            {
                search: next.search || undefined,
                category:
                    next.category && next.category !== 'all'
                        ? next.category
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

    function openForm(model: EquipmentModel | null): void {
        setEditing(model);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(EquipmentModelController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered = currentSearch !== '' || category !== 'all';

    return (
        <>
            <Head title={__('Equipment Models')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Equipment Models')}
                    description={__(
                        'The makes and specifications that equipment units are registered under.',
                    )}
                    icon={<Boxes />}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <Link href={categoryIndex()}>
                                    <Tags className="size-4" />
                                    {__('Categories')}
                                </Link>
                            </Button>
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Model')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Models')}
                        icon={<Boxes className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Categories')}
                        icon={<Tags className="size-5" />}
                        value={summary.categories}
                    />
                    <Stat
                        label={__('Registered Units')}
                        icon={<MonitorSmartphone className="size-5" />}
                        value={summary.units}
                    />
                    <Stat
                        label={__('Without Units')}
                        icon={<PackageOpen className="size-5" />}
                        value={summary.without_units}
                        hint={__('Models with no equipment yet')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search model, brand or manufacturer...',
                                )}
                            />
                            <Select
                                value={category}
                                onValueChange={(value) =>
                                    applyFilters({ category: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-48 bg-background"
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
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={equipmentModels}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[800px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Model')}</th>
                                <th className="px-6 py-3">{__('Category')}</th>
                                <th className="px-6 py-3">
                                    {__('Manufacturer')}
                                </th>
                                <th className="px-6 py-3 text-right">
                                    {__('Useful Life')}
                                </th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Units')}
                                </th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {equipmentModels.data.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={<Boxes className="size-6" />}
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No models match the filters',
                                                      )
                                                    : __(
                                                          'No equipment models found.',
                                                      )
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
                                                        {__('Add Model')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                equipmentModels.data.map((model) => (
                                    <tr
                                        key={model.id}
                                        onClick={() =>
                                            router.visit(
                                                modelShow.url(model.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-3">
                                            <p className="font-medium text-foreground">
                                                {model.model_name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {model.brand || '—'}
                                            </p>
                                        </td>
                                        <td className="px-6 py-3 text-muted-foreground">
                                            {model.equipment_category?.name ??
                                                '—'}
                                        </td>
                                        <td className="px-6 py-3 text-muted-foreground">
                                            {model.manufacturer || '—'}
                                        </td>
                                        <td className="px-6 py-3 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                            {model.default_useful_life
                                                ? __(':count years', {
                                                      count: model.default_useful_life,
                                                  })
                                                : '—'}
                                        </td>
                                        <td className="px-6 py-3 text-right font-mono text-foreground tabular-nums">
                                            {model.equipment_count ?? 0}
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
                                                                    modelShow.url(
                                                                        model.id,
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
                                                                            model,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <Pencil className="size-4" />
                                                                    {__('Edit')}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    disabled={
                                                                        (model.equipment_count ??
                                                                            0) >
                                                                        0
                                                                    }
                                                                    onSelect={() =>
                                                                        setDeleting(
                                                                            model,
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

            <EquipmentModelFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                equipmentModel={editing}
                categories={categories}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Equipment Model')}
                description={__(
                    'Delete the model ":name"? Models that have equipment units or procurement records cannot be deleted.',
                    { name: deleting?.model_name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

EquipmentModelIndex.layout = {
    breadcrumbs: [
        { title: __('Equipment'), href: '#' },
        { title: __('Models'), href: modelIndex() },
    ],
};

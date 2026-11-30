import { Head, router, usePage } from '@inertiajs/react';
import {
    Eye,
    Layers,
    Library,
    ListChecks,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import PositionNomenclatureController from '@/actions/App/Http/Controllers/Acl/PositionNomenclatureController';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDebounce } from '@/hooks/use-debounce';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { PositionConfigurationMenu } from '@/pages/organization-positions/components/position-configuration-menu';
import { index as organizationPositionsIndex } from '@/routes/organization-positions';
import {
    index as nomenclaturesIndex,
    show as nomenclatureShow,
} from '@/routes/position-nomenclatures';
import type { Auth } from '@/types';
import { NomenclatureFormModal } from './components/nomenclature-form-modal';
import type { PositionNomenclature } from './components/nomenclature-types';

type PageProps = {
    auth: Auth;
    nomenclatures: PositionNomenclature[];
    filters: { search: string };
};

export default function PositionNomenclatureIndex({
    nomenclatures,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'organization.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<PositionNomenclature | null>(null);
    const [deleting, setDeleting] = useState<PositionNomenclature | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    useEffect(() => {
        if (debouncedSearch !== currentSearch) {
            router.get(
                nomenclaturesIndex(),
                { search: debouncedSearch || undefined },
                { preserveState: true, preserveScroll: true, replace: true },
            );
        }
    }, [currentSearch, debouncedSearch]);

    const classificationCount = nomenclatures.reduce(
        (sum, nomenclature) => sum + (nomenclature.classifications_count ?? 0),
        0,
    );
    const dutyCount = nomenclatures.reduce(
        (sum, nomenclature) => sum + (nomenclature.responsibilities_count ?? 0),
        0,
    );

    function openForm(nomenclature: PositionNomenclature | null): void {
        setEditing(nomenclature);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function view(nomenclature: PositionNomenclature): void {
        router.visit(nomenclatureShow.url(nomenclature.id));
    }

    function destroyNomenclature(): void {
        if (!deleting) {
            return;
        }

        router.delete(PositionNomenclatureController.destroy.url(deleting.id), {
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
            <Head title={__('Position Nomenclatures')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Position Nomenclatures')}
                    description={__(
                        'Standard job titles for staff, with their grade and required qualification.',
                    )}
                    icon={<Library />}
                    actions={
                        <>
                            <PositionConfigurationMenu current="position-nomenclatures" />
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Position Nomenclature')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup>
                    <Stat
                        label={__('Nomenclatures')}
                        icon={<Library className="size-5" />}
                        value={nomenclatures.length}
                    />
                    <Stat
                        label={__('Classifications')}
                        icon={<Layers className="size-5" />}
                        value={classificationCount}
                        hint={__('Across all nomenclatures')}
                    />
                    <Stat
                        label={__('Duties')}
                        icon={<ListChecks className="size-5" />}
                        value={dutyCount}
                        hint={__('Across all nomenclatures')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__('Search name or qualification...')}
                        />
                    }
                    footer={
                        nomenclatures.length > 0 &&
                        __('Showing :count nomenclatures', {
                            count: nomenclatures.length,
                        })
                    }
                >
                    <table className="w-full min-w-[760px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Name')}</th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Grade')}
                                </th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('Duties')}
                                </th>
                                <th className="w-36 px-6 py-3 text-right">
                                    {__('Classifications')}
                                </th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {nomenclatures.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <EmptyState
                                            icon={
                                                <Library className="size-6" />
                                            }
                                            title={
                                                currentSearch
                                                    ? __(
                                                          'No nomenclatures match your search',
                                                      )
                                                    : __(
                                                          'No position nomenclatures yet',
                                                      )
                                            }
                                            action={
                                                mayManage &&
                                                !currentSearch && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__(
                                                            'Add Position Nomenclature',
                                                        )}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                nomenclatures.map((nomenclature) => {
                                    const isUsed =
                                        (nomenclature.histories_count ?? 0) > 0;

                                    return (
                                        <tr
                                            key={nomenclature.id}
                                            onClick={() => view(nomenclature)}
                                            className={tableRowClass}
                                        >
                                            <td className="max-w-md px-6 py-4">
                                                <p className="truncate font-medium text-foreground">
                                                    {nomenclature.name}
                                                </p>
                                                {nomenclature.qualification && (
                                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                                        {
                                                            nomenclature.qualification
                                                        }
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <Badge
                                                    variant="outline"
                                                    className="font-mono"
                                                >
                                                    {nomenclature.grade}
                                                </Badge>
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {nomenclature.responsibilities_count ??
                                                    0}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {nomenclature.classifications_count ??
                                                    0}
                                            </td>
                                            <td
                                                className="px-6 py-4"
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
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
                                                            className="w-52"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    view(
                                                                        nomenclature,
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
                                                                                nomenclature,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                        {__(
                                                                            'Edit',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        disabled={
                                                                            isUsed
                                                                        }
                                                                        onSelect={() =>
                                                                            setDeleting(
                                                                                nomenclature,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        <span className="flex flex-col">
                                                                            {__(
                                                                                'Delete',
                                                                            )}
                                                                            {isUsed && (
                                                                                <span className="text-xs text-muted-foreground">
                                                                                    {__(
                                                                                        'Recorded in staff classification histories',
                                                                                    )}
                                                                                </span>
                                                                            )}
                                                                        </span>
                                                                    </DropdownMenuItem>
                                                                </>
                                                            )}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <NomenclatureFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                nomenclature={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Position Nomenclature')}
                description={__(
                    'Delete ":name" with its duties and classifications? This cannot be undone.',
                    { name: deleting?.name ?? '' },
                )}
                processing={deleteProcessing}
                onCancel={() => setDeleting(null)}
                onConfirm={destroyNomenclature}
            />
        </>
    );
}

PositionNomenclatureIndex.layout = {
    breadcrumbs: [
        {
            title: __('Organization Positions'),
            href: organizationPositionsIndex(),
        },
        { title: __('Position Nomenclatures'), href: nomenclaturesIndex() },
    ],
};

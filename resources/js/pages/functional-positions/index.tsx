import { Head, router, usePage } from '@inertiajs/react';
import {
    Award,
    CircleCheck,
    Eye,
    GraduationCap,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
    TrendingUp,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import FunctionalPositionController from '@/actions/App/Http/Controllers/Acl/FunctionalPositionController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    StatusPill,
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
import { PositionConfigurationMenu } from '@/pages/organization-positions/components/position-configuration-menu';
import {
    index as functionalPositionsIndex,
    show as functionalPositionShow,
} from '@/routes/functional-positions';
import { index as organizationPositionsIndex } from '@/routes/organization-positions';
import type { Auth } from '@/types';
import type { FunctionalPosition } from './components/functional-position-form-modal';
import {
    FunctionalPositionFormModal,
    usageOf,
} from './components/functional-position-form-modal';

type PageProps = {
    auth: Auth;
    functionalPositions: FunctionalPosition[];
    summary: {
        total: number;
        active: number;
        lecturers: number;
        highest_grade: number;
    };
    filters: { search: string; status: string };
};

export default function FunctionalPositionIndex({
    functionalPositions,
    summary,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'organization.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<FunctionalPosition | null>(null);
    const [deleting, setDeleting] = useState<FunctionalPosition | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            functionalPositionsIndex(),
            {
                search: next.search || undefined,
                status:
                    next.status && next.status !== 'all'
                        ? next.status
                        : undefined,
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

    function openForm(position: FunctionalPosition | null): void {
        setEditing(position);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(FunctionalPositionController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered = currentSearch !== '' || status !== 'all';

    return (
        <>
            <Head title={__('Functional Positions')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Functional Positions')}
                    description={__(
                        'Functional (jabatan fungsional) positions with their level, grade and job value.',
                    )}
                    icon={<Award />}
                    actions={
                        <>
                            <PositionConfigurationMenu current="functional-positions" />
                            {mayManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Functional Position')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Functional Positions')}
                        icon={<Award className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Active')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.active}
                    />
                    <Stat
                        label={__('Held by Lecturers')}
                        icon={<GraduationCap className="size-5" />}
                        value={summary.lecturers}
                        hint={__('Positions with at least one lecturer')}
                    />
                    <Stat
                        label={__('Highest Grade')}
                        icon={<TrendingUp className="size-5" />}
                        value={summary.highest_grade}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search name, code, grade or job value...',
                                )}
                            />
                            <Select
                                value={status}
                                onValueChange={(value) =>
                                    applyFilters({ status: value })
                                }
                            >
                                <SelectTrigger
                                    className="w-40 bg-background"
                                    aria-label={__('Status')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Statuses')}
                                    </SelectItem>
                                    <SelectItem value="active">
                                        {__('Active')}
                                    </SelectItem>
                                    <SelectItem value="inactive">
                                        {__('Inactive')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        functionalPositions.length > 0 &&
                        __('Showing :count of :total functional positions', {
                            count: functionalPositions.length,
                            total: summary.total,
                        })
                    }
                >
                    <table className="w-full min-w-[860px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="w-28 px-6 py-3">{__('Code')}</th>
                                <th className="px-6 py-3">{__('Name')}</th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Level')}
                                </th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Grade')}
                                </th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('Job Value')}
                                </th>
                                <th className="w-28 px-6 py-3">
                                    {__('Status')}
                                </th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {functionalPositions.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={<Award className="size-6" />}
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No functional positions match the filters',
                                                      )
                                                    : __(
                                                          'No functional positions yet',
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
                                                        {__(
                                                            'Add Functional Position',
                                                        )}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                functionalPositions.map((position) => {
                                    const inUse = usageOf(position) > 0;

                                    return (
                                        <tr
                                            key={position.id}
                                            onClick={() =>
                                                router.visit(
                                                    functionalPositionShow.url(
                                                        position.id,
                                                    ),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="px-6 py-4">
                                                <Badge
                                                    variant="outline"
                                                    className="font-mono"
                                                >
                                                    {position.code}
                                                </Badge>
                                            </td>
                                            <td className="max-w-96 px-6 py-4">
                                                <p className="truncate font-medium text-foreground">
                                                    {position.name}
                                                </p>
                                                {position.description && (
                                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                                        {position.description}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right text-foreground tabular-nums">
                                                {position.level}
                                            </td>
                                            <td className="px-6 py-4 text-right text-foreground tabular-nums">
                                                {position.grade}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {position.job_value}
                                            </td>
                                            <td className="px-6 py-4">
                                                <StatusPill
                                                    active={position.is_active}
                                                />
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
                                                                    router.visit(
                                                                        functionalPositionShow.url(
                                                                            position.id,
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
                                                                                position,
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
                                                                        onSelect={() =>
                                                                            setDeleting(
                                                                                position,
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            inUse
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        <span className="flex flex-col">
                                                                            {__(
                                                                                'Delete',
                                                                            )}
                                                                            {inUse && (
                                                                                <span className="text-xs text-muted-foreground">
                                                                                    {__(
                                                                                        'Held by lecturers or recorded in employee histories',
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

            <FunctionalPositionFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                functionalPosition={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Functional Position')}
                description={__(
                    'Delete the functional position ":name"? This cannot be undone.',
                    {
                        name: deleting
                            ? `${deleting.code} — ${deleting.name}`
                            : '',
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

FunctionalPositionIndex.layout = {
    breadcrumbs: [
        {
            title: __('Organization Positions'),
            href: organizationPositionsIndex(),
        },
        { title: __('Functional Positions'), href: functionalPositionsIndex() },
    ],
};

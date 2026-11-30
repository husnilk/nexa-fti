import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    DoorOpen,
    Eye,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import BuildingController from '@/actions/App/Http/Controllers/BuildingController';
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
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as buildingsIndex,
    show as buildingShow,
} from '@/routes/buildings';
import { index as roomsIndex } from '@/routes/rooms';
import type { Auth, BuildingRow } from '@/types';
import { BuildingFormModal } from './components/building-form-modal';

type PageProps = {
    auth: Auth;
    buildings: BuildingRow[];
};

export default function BuildingsIndex({ buildings }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'building.manage');

    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<BuildingRow | null>(null);
    const [deleting, setDeleting] = useState<BuildingRow | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const term = search.trim().toLowerCase();
    const visible = buildings.filter(
        (building) =>
            building.name.toLowerCase().includes(term) ||
            building.code.toLowerCase().includes(term),
    );
    const roomCount = buildings.reduce(
        (sum, building) => sum + (building.rooms_count ?? 0),
        0,
    );
    const capacity = buildings.reduce(
        (sum, building) => sum + Number(building.rooms_sum_capacity ?? 0),
        0,
    );

    function openForm(building: BuildingRow | null): void {
        setEditing(building);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(BuildingController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    return (
        <>
            <Head title={__('Buildings')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Buildings')}
                    description={__('Campus buildings that rooms belong to.')}
                    icon={<Building2 />}
                    actions={
                        mayManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Building')}
                            </Button>
                        )
                    }
                >
                    <Link
                        href={roomsIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Rooms')}
                    </Link>
                </PageHeader>

                <StatGroup>
                    <Stat
                        label={__('Buildings')}
                        icon={<Building2 className="size-5" />}
                        value={buildings.length}
                    />
                    <Stat
                        label={__('Rooms')}
                        icon={<DoorOpen className="size-5" />}
                        value={roomCount}
                        hint={__('Across all buildings')}
                    />
                    <Stat
                        label={__('Total Capacity')}
                        icon={<Users className="size-5" />}
                        value={capacity.toLocaleString()}
                        hint={__('Seats across all rooms')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__('Search buildings...')}
                        />
                    }
                    footer={
                        visible.length > 0 &&
                        __('Showing :count of :total buildings', {
                            count: visible.length,
                            total: buildings.length,
                        })
                    }
                >
                    <table className="w-full min-w-[720px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="w-28 px-6 py-3">{__('Code')}</th>
                                <th className="px-6 py-3">
                                    {__('Building Name')}
                                </th>
                                <th className="w-28 px-6 py-3 text-right">
                                    {__('Rooms')}
                                </th>
                                <th className="w-32 px-6 py-3 text-right">
                                    {__('Capacity')}
                                </th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {visible.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <EmptyState
                                            icon={
                                                <Building2 className="size-6" />
                                            }
                                            title={
                                                buildings.length === 0
                                                    ? __('No buildings yet')
                                                    : __('No buildings found.')
                                            }
                                            action={
                                                mayManage &&
                                                buildings.length === 0 && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Building')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                visible.map((building) => {
                                    const hasRooms =
                                        (building.rooms_count ?? 0) > 0;

                                    return (
                                        <tr
                                            key={building.id}
                                            onClick={() =>
                                                router.visit(
                                                    buildingShow.url(
                                                        building.id,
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
                                                    {building.code}
                                                </Badge>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="font-medium text-foreground">
                                                    {building.name}
                                                </p>
                                                {building.description && (
                                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                                        {building.description}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {building.rooms_count ?? 0}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {Number(
                                                    building.rooms_sum_capacity ??
                                                        0,
                                                ).toLocaleString()}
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
                                                                        buildingShow.url(
                                                                            building.id,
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
                                                                                building,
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
                                                                                building,
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            hasRooms
                                                                        }
                                                                        className="cursor-pointer text-destructive focus:text-destructive"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        <span className="flex flex-col">
                                                                            {__(
                                                                                'Delete',
                                                                            )}
                                                                            {hasRooms && (
                                                                                <span className="text-xs text-muted-foreground">
                                                                                    {__(
                                                                                        'Still has rooms',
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

            <BuildingFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                building={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Building')}
                description={__(
                    'Delete the building ":name"? This cannot be undone.',
                    { name: deleting?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

BuildingsIndex.layout = {
    breadcrumbs: [
        { title: __('Rooms'), href: roomsIndex() },
        { title: __('Buildings'), href: buildingsIndex() },
    ],
};

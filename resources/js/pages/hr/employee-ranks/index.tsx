import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Award, Plus } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import EmployeeRankController from '@/actions/App/Http/Controllers/Hr/EmployeeRankController';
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
import { index as employeeRanksIndex } from '@/routes/employee-ranks';
import { index as employeesIndex } from '@/routes/employees';
import type { Auth, EmployeeRank } from '@/types';

type RankRow = EmployeeRank & { histories_count: number };

type RankForm = {
    code: string;
    name: string;
    order: string;
    description: string;
};

type PageProps = {
    auth: Auth;
    ranks: RankRow[];
    filters: { search?: string | null };
};

export default function EmployeeRankIndex({ ranks, filters }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'hr.manage');
    const { search, setSearch } = useSearchFilter(
        employeeRanksIndex().url,
        filters.search,
    );

    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<RankRow | null>(null);
    const [deleting, setDeleting] = useState<RankRow | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const form = useForm<RankForm>({
        code: '',
        name: '',
        order: '',
        description: '',
    });

    function openCreate(): void {
        const nextOrder = ranks.reduce((max, r) => Math.max(max, r.order), 0);
        setEditing(null);
        form.reset();
        form.setData('order', String(nextOrder + 1));
        form.clearErrors();
        setFormOpen(true);
    }

    function openEdit(rank: RankRow): void {
        setEditing(rank);
        form.setData({
            code: rank.code,
            name: rank.name,
            order: String(rank.order),
            description: rank.description ?? '',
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
            form.put(EmployeeRankController.update.url(editing.id), options);
        } else {
            form.post(EmployeeRankController.store.url(), options);
        }
    }

    function confirmDelete(): void {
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

    const columns: Column<RankRow>[] = [
        {
            key: 'order',
            header: __('Order'),
            className: 'w-20',
            cell: (rank) => (
                <span className="text-muted-foreground tabular-nums">
                    {rank.order}
                </span>
            ),
        },
        {
            key: 'code',
            header: __('Code'),
            className: 'w-28',
            cell: (rank) => (
                <Badge variant="outline" className="font-mono">
                    {rank.code}
                </Badge>
            ),
        },
        {
            key: 'name',
            header: __('Name'),
            className: 'min-w-48',
            cell: (rank) => <span className="font-medium">{rank.name}</span>,
        },
        {
            key: 'description',
            header: __('Description'),
            className: 'min-w-56',
            cell: (rank) =>
                rank.description ? (
                    <span className="line-clamp-2 text-muted-foreground">
                        {rank.description}
                    </span>
                ) : (
                    <MutedDash />
                ),
        },
        {
            key: 'histories',
            header: __('Records'),
            className: 'w-28',
            cell: (rank) => (
                <Badge variant="secondary" className="tabular-nums">
                    {rank.histories_count}
                </Badge>
            ),
        },
    ];

    return (
        <>
            <Head title={__('Employee Ranks')} />
            <HrConfigPage
                title={__('Employee Ranks')}
                description={__(
                    'Civil service ranks and grades (e.g. III/a Penata Muda), ordered from lowest to highest.',
                )}
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder={__('Search code or name...')}
                actionLabel={mayManage ? __('Add Employee Rank') : undefined}
                onAction={openCreate}
            >
                <ConfigTable
                    columns={columns}
                    rows={ranks}
                    rowKey={(rank) => rank.id}
                    actions={
                        mayManage
                            ? (rank) => (
                                  <RowActions
                                      onEdit={() => openEdit(rank)}
                                      onDelete={() => setDeleting(rank)}
                                      deleteBlockedReason={
                                          rank.histories_count > 0
                                              ? __(
                                                    'Recorded in employee rank histories',
                                                )
                                              : null
                                      }
                                  />
                              )
                            : undefined
                    }
                    empty={{
                        icon: Award,
                        title: search
                            ? __('No matching employee ranks')
                            : __('No employee ranks yet'),
                        description: search
                            ? __('Try a different search term.')
                            : __(
                                  'Add the rank ladder used for employee rank histories.',
                              ),
                        action:
                            !search && mayManage ? (
                                <Button onClick={openCreate}>
                                    <Plus />
                                    {__('Add Employee Rank')}
                                </Button>
                            ) : undefined,
                    }}
                />
            </HrConfigPage>

            <FormDialog
                open={formOpen}
                onOpenChange={setFormOpen}
                title={
                    editing ? __('Edit Employee Rank') : __('Add Employee Rank')
                }
                description={
                    editing
                        ? __('Update the details of this rank.')
                        : __('Create a new rank in the rank ladder.')
                }
                submitLabel={editing ? __('Save Changes') : __('Create')}
                processing={form.processing}
                onSubmit={submit}
            >
                <div className="grid gap-5 sm:grid-cols-2">
                    <FormField
                        id="code"
                        label={__('Code')}
                        required
                        error={form.errors.code}
                    >
                        <Input
                            id="code"
                            value={form.data.code}
                            onChange={(e) =>
                                form.setData('code', e.target.value)
                            }
                            placeholder={__('e.g. III/a')}
                            className="font-mono"
                            autoFocus
                        />
                    </FormField>
                    <FormField
                        id="order"
                        label={__('Order')}
                        required
                        hint={__('Lower numbers come first.')}
                        error={form.errors.order}
                    >
                        <Input
                            id="order"
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={form.data.order}
                            onChange={(e) =>
                                form.setData('order', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="name"
                    label={__('Name')}
                    required
                    error={form.errors.name}
                >
                    <Input
                        id="name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        placeholder={__('e.g. Penata Muda')}
                    />
                </FormField>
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
                        placeholder={__('Optional notes about this rank')}
                    />
                </FormField>
            </FormDialog>

            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title={__('Delete Employee Rank')}
                itemName={deleting ? `${deleting.code} — ${deleting.name}` : ''}
                processing={deleteProcessing}
                onConfirm={confirmDelete}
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

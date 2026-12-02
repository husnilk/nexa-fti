import { Head, router, usePage } from '@inertiajs/react';
import {
    CalendarClock,
    Clock,
    Eye,
    FileText,
    GraduationCap,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
    Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import TrainingController from '@/actions/App/Http/Controllers/Hr/TrainingController';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDebounce } from '@/hooks/use-debounce';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as trainingsIndex,
    show as trainingShow,
} from '@/routes/trainings';
import type { Auth } from '@/types';
import type { Training } from '@/types/hr';
import type { EmployeeOption } from './components/training-form-modal';
import { TrainingFormModal } from './components/training-form-modal';

type PageProps = {
    auth: Auth;
    trainings: Training[];
    summary: {
        total: number;
        upcoming: number;
        this_year_hours: number;
        participants: number;
    };
    employees: EmployeeOption[];
    filters: { search: string };
};

export default function TrainingsIndex({
    trainings,
    summary,
    employees,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = can(auth, 'training.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Training | null>(null);
    const [deleting, setDeleting] = useState<Training | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        if (debouncedSearch !== currentSearch) {
            router.get(
                trainingsIndex(),
                { search: debouncedSearch || undefined },
                { preserveState: true, preserveScroll: true, replace: true },
            );
        }
    }, [currentSearch, debouncedSearch]);

    function openForm(training: Training | null): void {
        setEditing(training);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(TrainingController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeleting(null),
        });
    }

    return (
        <>
            <Head title={__('Trainings')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<GraduationCap />}
                    title={__('Trainings')}
                    description={__(
                        'Training courses employees have taken, with their providers, hours and certificates.',
                    )}
                    actions={
                        canManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Training')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Trainings')}
                        icon={<GraduationCap className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Upcoming')}
                        icon={<CalendarClock className="size-5" />}
                        value={summary.upcoming}
                        hint={__('Starting after today')}
                    />
                    <Stat
                        label={__('Hours This Year')}
                        icon={<Clock className="size-5" />}
                        value={summary.this_year_hours}
                    />
                    <Stat
                        label={__('Trained Employees')}
                        icon={<Users className="size-5" />}
                        value={summary.participants}
                        hint={__('In at least one training')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__(
                                'Search title, provider or location...',
                            )}
                        />
                    }
                    footer={
                        trainings.length > 0 &&
                        __('Showing :count trainings', {
                            count: trainings.length,
                        })
                    }
                >
                    <table className="w-full min-w-[860px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Training')}</th>
                                <th className="px-6 py-3">{__('Period')}</th>
                                <th className="w-24 px-6 py-3 text-right">
                                    {__('Hours')}
                                </th>
                                <th className="w-32 px-6 py-3 text-right">
                                    {__('Participants')}
                                </th>
                                <th className="w-28 px-6 py-3">
                                    {__('Certificate')}
                                </th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {trainings.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <GraduationCap className="size-6" />
                                            }
                                            title={
                                                currentSearch
                                                    ? __(
                                                          'No trainings match your search',
                                                      )
                                                    : __('No trainings yet')
                                            }
                                            action={
                                                canManage &&
                                                !currentSearch && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Training')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                trainings.map((training) => (
                                    <tr
                                        key={training.id}
                                        onClick={() =>
                                            router.visit(
                                                trainingShow.url(training.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="max-w-80 px-6 py-4">
                                            <p className="truncate font-medium text-foreground">
                                                {training.title}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {training.provider}
                                                {training.location &&
                                                    ` · ${training.location}`}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatAttendanceDate(
                                                training.start_date,
                                            )}
                                            {training.end_date !==
                                                training.start_date &&
                                                ` – ${formatAttendanceDate(training.end_date)}`}
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {training.hours ?? '—'}
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {training.employees_count ?? 0}
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {training.certificate_url ? (
                                                <a
                                                    href={
                                                        training.certificate_url
                                                    }
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1.5 text-primary hover:underline"
                                                >
                                                    <FileText className="size-3.5" />
                                                    {__('View')}
                                                </a>
                                            ) : (
                                                <span className="text-muted-foreground/60">
                                                    —
                                                </span>
                                            )}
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
                                                        className="w-44"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                router.visit(
                                                                    trainingShow.url(
                                                                        training.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        {canManage && (
                                                            <>
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        openForm(
                                                                            training,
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
                                                                            training,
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

            <TrainingFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                training={editing}
                employees={employees}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Training')}
                description={__(
                    'Delete the training ":title"? Its participant list and certificate file are removed too. This cannot be undone.',
                    {
                        title: deleting?.title ?? '',
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

TrainingsIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Trainings'), href: trainingsIndex() },
    ],
};

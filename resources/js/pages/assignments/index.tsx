import { Head, router, usePage } from '@inertiajs/react';
import {
    AlarmClock,
    CircleCheck,
    ClipboardList,
    Eye,
    Hourglass,
    ListChecks,
    ListTodo,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import AssignmentController from '@/actions/App/Http/Controllers/AssignmentController';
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
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as assignmentsIndex,
    show as assignmentShow,
} from '@/routes/assignments';
import type { Auth } from '@/types';
import type { Assignment, AssignmentStatus } from '@/types/hr';
import {
    AssignmentPriorityLabel,
    AssignmentStatusBadge,
    assignmentStatusLabels,
} from './components/assignment-badges';
import type { EmployeeOption } from './components/assignment-form-modal';
import { AssignmentFormModal } from './components/assignment-form-modal';
import { isOverdue } from './components/assignment-utils';

type PageProps = {
    auth: Auth;
    assignments: Assignment[];
    summary: {
        assigned: number;
        in_progress: number;
        completed: number;
        overdue: number;
    };
    employees: EmployeeOption[];
    parentAssignments: { id: number; title: string }[];
    filters: { search: string; status: string };
};

export default function AssignmentsIndex({
    assignments,
    summary,
    employees,
    parentAssignments,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const getInitials = useInitials();
    const canManage = can(auth, 'assignment.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Assignment | null>(null);
    const [deleting, setDeleting] = useState<Assignment | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            assignmentsIndex(),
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

    function openForm(assignment: Assignment | null): void {
        setEditing(assignment);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(AssignmentController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeleting(null),
        });
    }

    const isFiltered = currentSearch !== '' || status !== 'all';

    return (
        <>
            <Head title={__('Assignments')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<ListChecks />}
                    title={__('Assignments')}
                    description={__(
                        'Tasks given to employees, with their schedule, priority and progress.',
                    )}
                    actions={
                        canManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('New Assignment')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Assigned')}
                        icon={<ListTodo className="size-5" />}
                        value={summary.assigned}
                        hint={__('Not started yet')}
                    />
                    <Stat
                        label={__('In Progress')}
                        icon={<Hourglass className="size-5" />}
                        value={summary.in_progress}
                    />
                    <Stat
                        label={__('Completed')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.completed}
                    />
                    <Stat
                        label={__('Overdue')}
                        icon={<AlarmClock className="size-5" />}
                        value={summary.overdue}
                        hint={__('Open and past the due date')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search assignments...')}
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
                                    {(
                                        Object.keys(
                                            assignmentStatusLabels,
                                        ) as AssignmentStatus[]
                                    ).map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {__(assignmentStatusLabels[option])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        assignments.length > 0 &&
                        __('Showing :count assignments', {
                            count: assignments.length,
                        })
                    }
                >
                    <table className="w-full min-w-[900px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">
                                    {__('Assignment')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Assigned To')}
                                </th>
                                <th className="px-6 py-3">{__('Due Date')}</th>
                                <th className="px-6 py-3">{__('Priority')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {assignments.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <ClipboardList className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No assignments match the filters',
                                                      )
                                                    : __('No assignments yet')
                                            }
                                            action={
                                                canManage &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('New Assignment')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                assignments.map((assignment) => {
                                    const overdue = isOverdue(assignment);

                                    return (
                                        <tr
                                            key={assignment.id}
                                            onClick={() =>
                                                router.visit(
                                                    assignmentShow.url(
                                                        assignment.id,
                                                    ),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="max-w-80 px-6 py-4">
                                                <p className="truncate font-medium text-foreground">
                                                    {assignment.title}
                                                </p>
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {assignment.parent
                                                        ? __('Part of :title', {
                                                              title: assignment
                                                                  .parent.title,
                                                          })
                                                        : __('By :name', {
                                                              name:
                                                                  assignment
                                                                      .assigned_by_employee
                                                                      ?.name ??
                                                                  '—',
                                                          })}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <Avatar className="size-8">
                                                        <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                            {getInitials(
                                                                assignment
                                                                    .assigned_to_employee
                                                                    ?.name ??
                                                                    '',
                                                            )}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <span className="truncate text-foreground">
                                                        {assignment
                                                            .assigned_to_employee
                                                            ?.name ?? '—'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td
                                                className={cn(
                                                    'px-6 py-4 whitespace-nowrap tabular-nums',
                                                    overdue
                                                        ? 'font-medium text-destructive'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                {assignment.due_date
                                                    ? formatAttendanceDate(
                                                          assignment.due_date,
                                                      )
                                                    : '—'}
                                                {overdue && (
                                                    <span className="block text-xs font-normal">
                                                        {__('Overdue')}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <AssignmentPriorityLabel
                                                    priority={
                                                        assignment.priority
                                                    }
                                                />
                                            </td>
                                            <td className="px-6 py-4">
                                                <AssignmentStatusBadge
                                                    status={assignment.status}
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
                                                            className="w-44"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    router.visit(
                                                                        assignmentShow.url(
                                                                            assignment.id,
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
                                                                                assignment,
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
                                                                                assignment,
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
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <AssignmentFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                assignment={editing}
                employees={employees}
                parentAssignments={parentAssignments}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Assignment')}
                description={__(
                    'Delete the assignment ":title"? Its sub-assignments and progress log are removed too. This cannot be undone.',
                    { title: deleting?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

AssignmentsIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Assignments'), href: assignmentsIndex() },
    ],
};

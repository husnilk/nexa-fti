import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Ban,
    CalendarDays,
    ClipboardList,
    GitBranch,
    History,
    NotebookText,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import AssignmentController from '@/actions/App/Http/Controllers/AssignmentController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import {
    dateOf,
    formatAttendanceDate,
} from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as assignmentsIndex,
    show as assignmentShow,
} from '@/routes/assignments';
import type { Auth } from '@/types';
import type { Assignment } from '@/types/hr';
import {
    AssignmentPriorityLabel,
    AssignmentStatusBadge,
} from './components/assignment-badges';
import type { EmployeeOption } from './components/assignment-form-modal';
import { AssignmentFormModal } from './components/assignment-form-modal';
import { isOverdue } from './components/assignment-utils';
import { ProgressFormModal } from './components/progress-form-modal';

type PageProps = {
    auth: Auth;
    assignment: Assignment;
    employees: EmployeeOption[];
    parentAssignments: { id: number; title: string }[];
};

export default function AssignmentShow({
    assignment,
    employees,
    parentAssignments,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = can(auth, 'assignment.manage');
    const isOpen = !['completed', 'cancelled'].includes(assignment.status);
    const overdue = isOverdue(assignment);
    const progresses = assignment.progresses ?? [];

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [progressOpen, setProgressOpen] = useState(false);
    const [progressKey, setProgressKey] = useState(0);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [processing, setProcessing] = useState(false);

    function cancelAssignment(): void {
        router.put(
            AssignmentController.update.url(assignment.id),
            {
                title: assignment.title,
                description: assignment.description,
                assigned_by: assignment.assigned_by,
                assigned_to: assignment.assigned_to,
                parent_id: assignment.parent_id,
                start_date: assignment.start_date
                    ? dateOf(assignment.start_date)
                    : null,
                due_date: assignment.due_date
                    ? dateOf(assignment.due_date)
                    : null,
                priority: assignment.priority,
                status: 'cancelled',
            },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => setCancelOpen(false),
            },
        );
    }

    function destroyAssignment(): void {
        router.delete(AssignmentController.destroy.url(assignment.id), {
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
        });
    }

    return (
        <>
            <Head title={assignment.title} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={assignmentsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Assignments')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <ClipboardList className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {assignment.title}
                            </h1>
                            <AssignmentStatusBadge status={assignment.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <AssignmentPriorityLabel
                                priority={assignment.priority}
                            />
                            {assignment.parent && (
                                <Link
                                    href={assignmentShow(assignment.parent.id)}
                                    className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
                                >
                                    <GitBranch className="size-3.5" />
                                    {__('Part of :title', {
                                        title: assignment.parent.title,
                                    })}
                                </Link>
                            )}
                        </div>
                    </div>
                    {canManage && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {isOpen && (
                                <Button
                                    onClick={() => {
                                        setProgressKey((key) => key + 1);
                                        setProgressOpen(true);
                                    }}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Log Progress')}
                                </Button>
                            )}
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setFormKey((key) => key + 1);
                                    setFormOpen(true);
                                }}
                                className="cursor-pointer gap-2"
                            >
                                <Pencil className="size-4" />
                                {__('Edit')}
                            </Button>
                            {isOpen && (
                                <Button
                                    variant="outline"
                                    onClick={() => setCancelOpen(true)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Ban className="size-4" />
                                    {__('Cancel Assignment')}
                                </Button>
                            )}
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => setDeleteOpen(true)}
                                aria-label={__('Delete')}
                                className="cursor-pointer text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                            </Button>
                        </div>
                    )}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="min-w-0 space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Details')}
                            icon={<CalendarDays className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                                <Metric
                                    label={__('Assigned To')}
                                    value={
                                        <span className="text-base">
                                            {assignment.assigned_to_employee
                                                ?.name ?? '—'}
                                        </span>
                                    }
                                />
                                <Metric
                                    label={__('Assigned By')}
                                    value={
                                        <span className="text-base">
                                            {assignment.assigned_by_employee
                                                ?.name ?? '—'}
                                        </span>
                                    }
                                />
                                <Metric
                                    label={__('Start Date')}
                                    value={
                                        <span className="text-base">
                                            {assignment.start_date
                                                ? formatAttendanceDate(
                                                      assignment.start_date,
                                                  )
                                                : '—'}
                                        </span>
                                    }
                                />
                                <Metric
                                    label={__('Due Date')}
                                    value={
                                        <span
                                            className={cn(
                                                'text-base',
                                                overdue && 'text-destructive',
                                            )}
                                        >
                                            {assignment.due_date
                                                ? formatAttendanceDate(
                                                      assignment.due_date,
                                                  )
                                                : '—'}
                                            {overdue && (
                                                <span className="block text-xs font-medium">
                                                    {__('Overdue')}
                                                </span>
                                            )}
                                        </span>
                                    }
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Description')}
                            icon={<NotebookText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {assignment.description || (
                                    <span className="text-muted-foreground">
                                        {__('No description.')}
                                    </span>
                                )}
                            </p>
                        </SectionCard>
                    </div>

                    <SectionCard
                        title={__('Progress Log')}
                        icon={<History className="size-4" />}
                        action={
                            <span className="rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
                                {progresses.length}
                            </span>
                        }
                        flush
                    >
                        {progresses.length === 0 ? (
                            <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                {__('No progress logged yet.')}
                            </p>
                        ) : (
                            <ol className="divide-y">
                                {progresses.map((progress) => (
                                    <li
                                        key={progress.id}
                                        className="space-y-1.5 px-6 py-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <p className="text-sm font-medium text-foreground tabular-nums">
                                                {formatAttendanceDate(
                                                    progress.progress_date,
                                                )}
                                            </p>
                                            <AssignmentStatusBadge
                                                status={progress.status}
                                            />
                                        </div>
                                        {progress.employee && (
                                            <p className="text-xs text-muted-foreground">
                                                {progress.employee.name}
                                            </p>
                                        )}
                                        {progress.description && (
                                            <p className="text-sm whitespace-pre-line text-foreground">
                                                {progress.description}
                                            </p>
                                        )}
                                    </li>
                                ))}
                            </ol>
                        )}
                    </SectionCard>
                </div>
            </div>

            <AssignmentFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                assignment={assignment}
                employees={employees}
                parentAssignments={parentAssignments}
            />

            <ProgressFormModal
                key={`progress-${progressKey}`}
                open={progressOpen}
                onOpenChange={setProgressOpen}
                assignment={assignment}
            />

            <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{__('Cancel Assignment')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Mark ":title" as cancelled? It stays on record and can be reopened by editing its status.',
                                {
                                    title: assignment.title,
                                },
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setCancelOpen(false)}
                            className="cursor-pointer"
                        >
                            {__('Keep Assignment')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={cancelAssignment}
                            disabled={processing}
                            className="cursor-pointer gap-2"
                        >
                            <Ban className="size-4" />
                            {__('Cancel Assignment')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Assignment')}
                description={__(
                    'Delete the assignment ":title"? Its sub-assignments and progress log are removed too. This cannot be undone.',
                    { title: assignment.title },
                )}
                processing={processing}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyAssignment}
            />
        </>
    );
}

AssignmentShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Assignments'), href: assignmentsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

import { useForm } from '@inertiajs/react';
import {
    CalendarClock,
    ListTodo,
    Pencil,
    Plus,
    Trash2,
    TrendingUp,
    UserRound,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import {
    destroy as taskDestroy,
    store as taskStore,
    update as taskUpdate,
} from '@/actions/App/Http/Controllers/CommitteeTaskController';
import {
    destroy as progressDestroy,
    store as progressStore,
    update as progressUpdate,
} from '@/actions/App/Http/Controllers/CommitteeTaskProgressController';
import { SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import {
    dateOf,
    formatAttendanceDate,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import {
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import type {
    CommitteeMember,
    CommitteeTask,
    CommitteeTaskPriority,
    CommitteeTaskProgress,
    CommitteeTaskStatus,
} from '@/types';
import {
    memberName,
    percent,
    priorities,
    PriorityBadge,
    priorityLabels,
    ProgressBar,
    RowMenu,
    TaskStatusBadge,
    taskStatuses,
    taskStatusLabels,
} from './committee-utils';
import { useRecordDelete } from './use-record-delete';

const UNASSIGNED = 'none';

/** Add or edit a task. Mount with a fresh `key` per open. */
function TaskFormModal({
    open,
    onOpenChange,
    committeeId,
    task,
    members,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    committeeId: string;
    task: CommitteeTask | null;
    members: CommitteeMember[];
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        committee_id: committeeId,
        title: task?.title ?? '',
        description: task?.description ?? '',
        assigned_to: task?.assigned_to ?? '',
        start_date: task?.start_date ? dateOf(task.start_date) : '',
        due_date: task?.due_date ? dateOf(task.due_date) : '',
        priority: (task?.priority ?? 'medium') as CommitteeTaskPriority,
        status: (task?.status ?? 'open') as CommitteeTaskStatus,
        completion_percentage: String(percent(task?.completion_percentage)),
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (task) {
            patch(taskUpdate.url(task.id), options);
        } else {
            post(taskStore.url(), options);
        }
    }

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={task ? __('Edit Task') : __('Add Task')}
            description={__('What needs doing, by whom and by when.')}
            processing={processing}
            onSubmit={handleSubmit}
            className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
        >
            <FormField id="task-title" label={__('Title')} error={errors.title}>
                <Input
                    id="task-title"
                    value={data.title}
                    maxLength={255}
                    onChange={(e) => setData('title', e.target.value)}
                    required
                />
            </FormField>

            <FormField
                id="task-description"
                label={__('Description')}
                error={errors.description}
                optional
            >
                <Textarea
                    id="task-description"
                    rows={3}
                    value={data.description}
                    onChange={(e) => setData('description', e.target.value)}
                />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-3">
                <FormField
                    id="task-assignee"
                    label={__('Assigned To')}
                    error={errors.assigned_to}
                >
                    <Select
                        value={data.assigned_to || UNASSIGNED}
                        onValueChange={(value) =>
                            setData(
                                'assigned_to',
                                value === UNASSIGNED ? '' : value,
                            )
                        }
                    >
                        <SelectTrigger id="task-assignee">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={UNASSIGNED}>
                                {__('Unassigned')}
                            </SelectItem>
                            {members.map((member) => (
                                <SelectItem key={member.id} value={member.id}>
                                    {memberName(member)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
                <FormField
                    id="task-start"
                    label={__('Start Date')}
                    error={errors.start_date}
                >
                    <Input
                        id="task-start"
                        type="date"
                        value={data.start_date}
                        onChange={(e) => setData('start_date', e.target.value)}
                    />
                </FormField>
                <FormField
                    id="task-due"
                    label={__('Due Date')}
                    error={errors.due_date}
                >
                    <Input
                        id="task-due"
                        type="date"
                        value={data.due_date}
                        min={data.start_date || undefined}
                        onChange={(e) => setData('due_date', e.target.value)}
                    />
                </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <FormField
                    id="task-priority"
                    label={__('Priority')}
                    error={errors.priority}
                >
                    <Select
                        value={data.priority}
                        onValueChange={(value) =>
                            setData('priority', value as CommitteeTaskPriority)
                        }
                    >
                        <SelectTrigger id="task-priority">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {priorities.map((priority) => (
                                <SelectItem key={priority} value={priority}>
                                    {__(priorityLabels[priority])}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
                <FormField
                    id="task-status"
                    label={__('Status')}
                    error={errors.status}
                >
                    <Select
                        value={data.status}
                        onValueChange={(value) =>
                            setData('status', value as CommitteeTaskStatus)
                        }
                    >
                        <SelectTrigger id="task-status">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {taskStatuses.map((status) => (
                                <SelectItem key={status} value={status}>
                                    {__(taskStatusLabels[status])}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
                <FormField
                    id="task-completion"
                    label={__('Completion (%)')}
                    error={errors.completion_percentage}
                >
                    <Input
                        id="task-completion"
                        type="number"
                        min={0}
                        max={100}
                        value={data.completion_percentage}
                        onChange={(e) =>
                            setData('completion_percentage', e.target.value)
                        }
                    />
                </FormField>
            </div>
        </RecordFormDialog>
    );
}

/**
 * Log progress on a task, or correct an entry. Mount with a fresh `key` per
 * open.
 */
function ProgressFormModal({
    open,
    onOpenChange,
    task,
    progress,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    task: CommitteeTask;
    progress: CommitteeTaskProgress | null;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        committee_task_id: task.id,
        progress_date: progress
            ? dateOf(progress.progress_date)
            : todayString(),
        progress_percentage: String(
            percent(
                progress?.progress_percentage ?? task.completion_percentage,
            ),
        ),
        description: progress?.description ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (progress) {
            patch(progressUpdate.url(progress.id), options);
        } else {
            post(progressStore.url(), options);
        }
    }

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={progress ? __('Edit Progress') : __('Log Progress')}
            description={__(
                'The latest update sets the task completion; 100% completes it.',
            )}
            processing={processing}
            onSubmit={handleSubmit}
        >
            <p className="rounded-md bg-muted/50 px-3 py-2 text-sm font-medium text-foreground">
                {task.title}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                    id="progress-date"
                    label={__('Date')}
                    error={errors.progress_date}
                >
                    <Input
                        id="progress-date"
                        type="date"
                        value={data.progress_date}
                        onChange={(e) =>
                            setData('progress_date', e.target.value)
                        }
                        required
                    />
                </FormField>
                <FormField
                    id="progress-percentage"
                    label={__('Completion (%)')}
                    error={errors.progress_percentage}
                >
                    <Input
                        id="progress-percentage"
                        type="number"
                        min={0}
                        max={100}
                        value={data.progress_percentage}
                        onChange={(e) =>
                            setData('progress_percentage', e.target.value)
                        }
                        required
                    />
                </FormField>
            </div>
            <FormField
                id="progress-description"
                label={__('What was done')}
                error={errors.description}
            >
                <Textarea
                    id="progress-description"
                    rows={3}
                    value={data.description}
                    onChange={(e) => setData('description', e.target.value)}
                    required
                />
            </FormField>
        </RecordFormDialog>
    );
}

/** The committee's tasks with their progress logs, managed through pop-ups. */
export function TasksCard({
    committeeId,
    tasks,
    members,
    mayManage,
}: {
    committeeId: string;
    tasks: CommitteeTask[];
    members: CommitteeMember[];
    mayManage: boolean;
}) {
    const [taskForm, setTaskForm] = useState<{
        open: boolean;
        key: number;
        task: CommitteeTask | null;
    }>({ open: false, key: 0, task: null });
    const [progressForm, setProgressForm] = useState<{
        open: boolean;
        key: number;
        task: CommitteeTask | null;
        progress: CommitteeTaskProgress | null;
    }>({ open: false, key: 0, task: null, progress: null });
    const { confirm, dialog } = useRecordDelete();

    const membersById = new Map(members.map((member) => [member.id, member]));

    function openTask(task: CommitteeTask | null): void {
        setTaskForm((form) => ({ open: true, key: form.key + 1, task }));
    }

    function openProgress(
        task: CommitteeTask,
        progress: CommitteeTaskProgress | null,
    ): void {
        setProgressForm((form) => ({
            open: true,
            key: form.key + 1,
            task,
            progress,
        }));
    }

    return (
        <>
            <SectionCard
                title={__('Tasks (:count)', { count: tasks.length })}
                icon={<ListTodo className="size-4" />}
                flush
                action={
                    mayManage && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openTask(null)}
                            className="cursor-pointer gap-1.5"
                        >
                            <Plus className="size-3.5" />
                            {__('Add')}
                        </Button>
                    )
                }
            >
                {tasks.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No tasks added yet.')}
                    </p>
                ) : (
                    <ul className="divide-y">
                        {tasks.map((task) => {
                            const progresses =
                                task.committee_task_progresses ?? [];
                            const assignee = task.assigned_to
                                ? membersById.get(task.assigned_to)
                                : undefined;

                            return (
                                <li
                                    key={task.id}
                                    className="space-y-3 px-6 py-4"
                                >
                                    <div className="flex items-start gap-3">
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="font-medium text-foreground">
                                                    {task.title}
                                                </p>
                                                <TaskStatusBadge
                                                    status={task.status}
                                                />
                                                <PriorityBadge
                                                    priority={task.priority}
                                                />
                                            </div>
                                            {task.description && (
                                                <p className="text-sm whitespace-pre-line text-muted-foreground">
                                                    {task.description}
                                                </p>
                                            )}
                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                                <span className="inline-flex items-center gap-1">
                                                    <UserRound className="size-3.5" />
                                                    {assignee
                                                        ? memberName(assignee)
                                                        : __('Unassigned')}
                                                </span>
                                                {task.due_date && (
                                                    <span className="inline-flex items-center gap-1 tabular-nums">
                                                        <CalendarClock className="size-3.5" />
                                                        {__('Due :date', {
                                                            date: formatAttendanceDate(
                                                                task.due_date,
                                                            ),
                                                        })}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="w-36 shrink-0 pt-1">
                                            <ProgressBar
                                                value={percent(
                                                    task.completion_percentage,
                                                )}
                                            />
                                        </div>
                                        {mayManage && (
                                            <RowMenu
                                                actions={[
                                                    {
                                                        label: __(
                                                            'Log Progress',
                                                        ),
                                                        icon: (
                                                            <TrendingUp className="size-4" />
                                                        ),
                                                        onSelect: () =>
                                                            openProgress(
                                                                task,
                                                                null,
                                                            ),
                                                    },
                                                    {
                                                        label: __('Edit'),
                                                        icon: (
                                                            <Pencil className="size-4" />
                                                        ),
                                                        onSelect: () =>
                                                            openTask(task),
                                                    },
                                                    {
                                                        label: __('Delete'),
                                                        icon: (
                                                            <Trash2 className="size-4" />
                                                        ),
                                                        destructive: true,
                                                        onSelect: () =>
                                                            confirm({
                                                                url: taskDestroy.url(
                                                                    task.id,
                                                                ),
                                                                title: __(
                                                                    'Delete Task',
                                                                ),
                                                                description: __(
                                                                    'Delete the task ":title" and its progress log? This cannot be undone.',
                                                                    {
                                                                        title: task.title,
                                                                    },
                                                                ),
                                                            }),
                                                    },
                                                ]}
                                            />
                                        )}
                                    </div>

                                    {progresses.length > 0 && (
                                        <ol className="ml-1 space-y-2 border-l pl-4">
                                            {progresses.map((progress) => (
                                                <li
                                                    key={progress.id}
                                                    className="group flex items-start gap-2 text-sm"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-xs text-muted-foreground tabular-nums">
                                                            {formatAttendanceDate(
                                                                progress.progress_date,
                                                            )}{' '}
                                                            ·{' '}
                                                            <span className="font-medium text-foreground">
                                                                {percent(
                                                                    progress.progress_percentage,
                                                                )}
                                                                %
                                                            </span>
                                                            {progress.created_by &&
                                                                ` · ${progress.created_by.name}`}
                                                        </p>
                                                        <p className="whitespace-pre-line text-foreground">
                                                            {
                                                                progress.description
                                                            }
                                                        </p>
                                                    </div>
                                                    {mayManage && (
                                                        <RowMenu
                                                            className="size-7"
                                                            actions={[
                                                                {
                                                                    label: __(
                                                                        'Edit',
                                                                    ),
                                                                    icon: (
                                                                        <Pencil className="size-4" />
                                                                    ),
                                                                    onSelect:
                                                                        () =>
                                                                            openProgress(
                                                                                task,
                                                                                progress,
                                                                            ),
                                                                },
                                                                {
                                                                    label: __(
                                                                        'Remove',
                                                                    ),
                                                                    icon: (
                                                                        <Trash2 className="size-4" />
                                                                    ),
                                                                    destructive: true,
                                                                    onSelect:
                                                                        () =>
                                                                            confirm(
                                                                                {
                                                                                    url: progressDestroy.url(
                                                                                        progress.id,
                                                                                    ),
                                                                                    title: __(
                                                                                        'Remove Progress',
                                                                                    ),
                                                                                    description:
                                                                                        __(
                                                                                            'Remove this progress entry from the log?',
                                                                                        ),
                                                                                },
                                                                            ),
                                                                },
                                                            ]}
                                                        />
                                                    )}
                                                </li>
                                            ))}
                                        </ol>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </SectionCard>

            <TaskFormModal
                key={`task-${taskForm.key}`}
                open={taskForm.open}
                onOpenChange={(open) =>
                    setTaskForm((form) => ({ ...form, open }))
                }
                committeeId={committeeId}
                task={taskForm.task}
                members={members}
            />

            {progressForm.task && (
                <ProgressFormModal
                    key={`progress-${progressForm.key}`}
                    open={progressForm.open}
                    onOpenChange={(open) =>
                        setProgressForm((form) => ({ ...form, open }))
                    }
                    task={progressForm.task}
                    progress={progressForm.progress}
                />
            )}

            {dialog}
        </>
    );
}

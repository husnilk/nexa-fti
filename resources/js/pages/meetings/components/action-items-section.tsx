import { router, useForm } from '@inertiajs/react';
import {
    CalendarDays,
    CircleCheck,
    ListChecks,
    Plus,
    UserRound,
} from 'lucide-react';
import { SectionCard } from '@/components/management-ui';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import {
    dateOf,
    formatAttendanceDate,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import {
    ConfirmDeleteDialog,
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import { useRecordManager } from '@/pages/employees/components/use-record-manager';
import {
    destroy as actionDestroy,
    store as actionStore,
    update as actionUpdate,
} from '@/routes/meeting-action-items';
import type {
    MeetingActionItem,
    MeetingActionStatus,
    MeetingEmployee,
} from '@/types';
import {
    ActionStatusBadge,
    actionStatusLabels,
    OptionalEmployeePicker,
} from './meeting-utils';
import { EnumSelect } from './participants-section';
import { AddButton, RowMenu, SectionEmptyNote } from './row-menu';

type ActionForm = {
    meeting_id: string;
    title: string;
    description: string;
    assigned_to: string;
    due_date: string;
    status: MeetingActionStatus;
};

function isOverdue(action: MeetingActionItem): boolean {
    return (
        action.due_date !== null &&
        ['open', 'in_progress'].includes(action.status) &&
        dateOf(action.due_date) < todayString()
    );
}

/** Follow-ups agreed in the meeting, who owns them and when they are due. */
export function ActionItemsSection({
    meetingId,
    actions,
    employees,
    mayManage,
}: {
    meetingId: string;
    actions: MeetingActionItem[];
    employees: MeetingEmployee[];
    mayManage: boolean;
}) {
    const form = useForm<ActionForm>({
        meeting_id: meetingId,
        title: '',
        description: '',
        assigned_to: '',
        due_date: '',
        status: 'open',
    });
    const manager = useRecordManager<ActionForm, MeetingActionItem>({
        form,
        storeUrl: actionStore.url(),
        updateUrl: (id) => actionUpdate.url(String(id)),
        destroyUrl: (id) => actionDestroy.url(String(id)),
        multipart: false,
        toFormData: (action) => ({
            meeting_id: meetingId,
            title: action.title,
            description: action.description ?? '',
            assigned_to: action.assigned_to_id ?? '',
            due_date: action.due_date ? dateOf(action.due_date) : '',
            status: action.status,
        }),
    });

    function markCompleted(action: MeetingActionItem): void {
        router.patch(
            actionUpdate.url(action.id),
            {
                title: action.title,
                description: action.description,
                assigned_to: action.assigned_to_id || null,
                due_date: action.due_date ? dateOf(action.due_date) : null,
                status: 'completed',
            },
            { preserveScroll: true },
        );
    }

    const done = actions.filter(
        (action) => action.status === 'completed',
    ).length;

    return (
        <>
            <SectionCard
                title={__('Action Items (:done/:count done)', {
                    done,
                    count: actions.length,
                })}
                icon={<ListChecks className="size-4" />}
                flush
                action={
                    mayManage && (
                        <AddButton
                            label={__('Add')}
                            icon={<Plus className="size-3.5" />}
                            onClick={manager.openCreate}
                        />
                    )
                }
            >
                {actions.length === 0 ? (
                    <SectionEmptyNote>
                        {__('No action items yet.')}
                    </SectionEmptyNote>
                ) : (
                    <ul className="divide-y">
                        {actions.map((action) => (
                            <li
                                key={action.id}
                                className="flex items-start gap-3 px-6 py-3"
                            >
                                <div className="min-w-0 flex-1 space-y-1">
                                    <p
                                        className={cn(
                                            'text-sm font-medium text-foreground',
                                            action.status === 'cancelled' &&
                                                'text-muted-foreground line-through',
                                        )}
                                    >
                                        {action.title}
                                    </p>
                                    {action.description && (
                                        <p className="text-xs whitespace-pre-line text-muted-foreground">
                                            {action.description}
                                        </p>
                                    )}
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                                        <span className="inline-flex items-center gap-1">
                                            <UserRound className="size-3" />
                                            {action.assigned_to?.name ??
                                                __('Unassigned')}
                                        </span>
                                        {action.due_date && (
                                            <span
                                                className={cn(
                                                    'inline-flex items-center gap-1 tabular-nums',
                                                    isOverdue(action) &&
                                                        'font-medium text-destructive',
                                                )}
                                            >
                                                <CalendarDays className="size-3" />
                                                {isOverdue(action)
                                                    ? __(
                                                          'Overdue since :date',
                                                          {
                                                              date: formatAttendanceDate(
                                                                  action.due_date,
                                                              ),
                                                          },
                                                      )
                                                    : __('Due :date', {
                                                          date: formatAttendanceDate(
                                                              action.due_date,
                                                          ),
                                                      })}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <ActionStatusBadge status={action.status} />
                                {mayManage && (
                                    <RowMenu
                                        actions={
                                            action.status === 'completed'
                                                ? []
                                                : [
                                                      {
                                                          label: __(
                                                              'Mark as Completed',
                                                          ),
                                                          icon: (
                                                              <CircleCheck className="size-4" />
                                                          ),
                                                          onSelect: () =>
                                                              markCompleted(
                                                                  action,
                                                              ),
                                                      },
                                                  ]
                                        }
                                        onEdit={() => manager.openEdit(action)}
                                        onDelete={() =>
                                            manager.requestDelete(action)
                                        }
                                    />
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <RecordFormDialog
                open={manager.isFormOpen}
                onClose={manager.closeForm}
                title={
                    manager.isEditing
                        ? __('Edit Action Item')
                        : __('Add Action Item')
                }
                description={__('A follow-up agreed in the meeting.')}
                processing={form.processing}
                onSubmit={manager.submit}
            >
                <FormField
                    id="action-title"
                    label={__('Title')}
                    error={form.errors.title}
                >
                    <Input
                        id="action-title"
                        value={form.data.title}
                        maxLength={255}
                        onChange={(e) => form.setData('title', e.target.value)}
                        required
                    />
                </FormField>
                <FormField
                    id="action-description"
                    label={__('Description')}
                    error={form.errors.description}
                    optional
                >
                    <Textarea
                        id="action-description"
                        rows={3}
                        value={form.data.description}
                        onChange={(e) =>
                            form.setData('description', e.target.value)
                        }
                    />
                </FormField>
                <FormField
                    id="action-assignee"
                    label={__('Assigned To')}
                    error={form.errors.assigned_to}
                    optional
                >
                    <OptionalEmployeePicker
                        id="action-assignee"
                        employees={employees}
                        value={form.data.assigned_to}
                        onChange={(value) => form.setData('assigned_to', value)}
                    />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="action-due"
                        label={__('Due Date')}
                        error={form.errors.due_date}
                        optional
                    >
                        <Input
                            id="action-due"
                            type="date"
                            value={form.data.due_date}
                            onChange={(e) =>
                                form.setData('due_date', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="action-status"
                        label={__('Status')}
                        error={form.errors.status}
                    >
                        <EnumSelect
                            id="action-status"
                            value={form.data.status}
                            labels={actionStatusLabels}
                            onChange={(value) => form.setData('status', value)}
                        />
                    </FormField>
                </div>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Delete Action Item')}
                description={__(
                    'Delete the action item ":title"? This cannot be undone.',
                    { title: manager.deleting?.title ?? '' },
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

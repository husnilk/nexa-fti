import { ListTodo } from 'lucide-react';
import { SectionCard } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { show as committeeShow } from '@/routes/committees';
import { show as meetingShow } from '@/routes/meetings';
import type { DashboardMyTasks, DashboardTask } from '@/types/dashboard';
import {
    daysUntil,
    formatDate,
    ListLink,
    SectionEmpty,
} from './dashboard-utils';

/**
 * Committee tasks and meeting action items assigned to the user, soonest due
 * first, with overdue ones called out.
 */
export function MyTasksCard({
    myTasks,
    today,
}: {
    myTasks: DashboardMyTasks;
    today: string;
}) {
    const groups = [
        {
            title: __('Committee Tasks'),
            tasks: myTasks.committeeTasks,
            href: myTasks.canOpenCommitteeTasks
                ? (task: DashboardTask) =>
                      `${committeeShow.url(task.committee_id ?? task.id)}#tasks`
                : null,
        },
        {
            title: __('Meeting Action Items'),
            tasks: myTasks.actionItems,
            href: myTasks.canOpenActionItems
                ? (task: DashboardTask) =>
                      meetingShow(task.meeting_id ?? task.id, {
                          query: { tab: 'actions' },
                      })
                : null,
        },
    ].filter((group) => group.tasks.length > 0);

    return (
        <SectionCard
            title={__('My Tasks')}
            icon={<ListTodo className="size-4" />}
            flush
        >
            {groups.length === 0 ? (
                <SectionEmpty>
                    {__('No open tasks assigned to you.')}
                </SectionEmpty>
            ) : (
                <div className="divide-y">
                    {groups.map((group) => (
                        <div key={group.title}>
                            <p className="bg-muted/30 px-6 py-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                {group.title}
                            </p>
                            <ul className="divide-y">
                                {group.tasks.map((task) => {
                                    const content = (
                                        <TaskRow task={task} today={today} />
                                    );

                                    return (
                                        <li key={task.id}>
                                            {group.href ? (
                                                <ListLink
                                                    href={group.href(task)}
                                                >
                                                    {content}
                                                </ListLink>
                                            ) : (
                                                <div className="px-6 py-3">
                                                    {content}
                                                </div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </div>
            )}
        </SectionCard>
    );
}

function TaskRow({ task, today }: { task: DashboardTask; today: string }) {
    const daysLeft = task.due_date ? daysUntil(task.due_date, today) : null;
    const isOverdue = daysLeft !== null && daysLeft < 0;

    let dueLabel = __('No due date');

    if (daysLeft !== null && task.due_date) {
        if (isOverdue) {
            dueLabel = __('Overdue since :date', {
                date: formatDate(task.due_date),
            });
        } else if (daysLeft === 0) {
            dueLabel = __('Due today');
        } else {
            dueLabel = __('Due :date', { date: formatDate(task.due_date) });
        }
    }

    return (
        <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
                {task.title}
            </p>
            <p className="truncate text-xs text-muted-foreground">
                <span
                    className={cn(
                        isOverdue && 'font-medium text-destructive',
                        daysLeft === 0 && 'font-medium text-foreground',
                    )}
                >
                    {dueLabel}
                </span>
                {task.context && <> · {task.context}</>}
            </p>
        </div>
    );
}

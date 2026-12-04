import { Head, usePage } from '@inertiajs/react';
import { FlaskConical, BookOpenText, Plane, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageHeader, Stat, StatGroup } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { AcademicCard } from '@/pages/dashboard/components/academic-card';
import { AgendaCard } from '@/pages/dashboard/components/agenda-card';
import { formatDate } from '@/pages/dashboard/components/dashboard-utils';
import { MyDayCard } from '@/pages/dashboard/components/my-day-card';
import { MyTasksCard } from '@/pages/dashboard/components/my-tasks-card';
import { OperationsCard } from '@/pages/dashboard/components/operations-card';
import { PendingActionsCard } from '@/pages/dashboard/components/pending-actions-card';
import { can } from '@/pages/employees/components/employee-utils';
import { dashboard } from '@/routes';
import type { Auth } from '@/types';
import type {
    DashboardAcademic,
    DashboardAgenda,
    DashboardGlance,
    DashboardMyDay,
    DashboardMyTasks,
    DashboardOperations,
    DashboardPendingAction,
} from '@/types/dashboard';

type PageProps = {
    auth: Auth;
    today: string;
    myDay: DashboardMyDay | null;
    pendingActions: DashboardPendingAction[] | null;
    myTasks: DashboardMyTasks;
    glance: DashboardGlance | null;
    agenda: DashboardAgenda;
    operations: DashboardOperations | null;
    academic: DashboardAcademic | null;
};

function greeting(name: string): string {
    const hour = new Date().getHours();

    if (hour < 11) {
        return __('Good morning, :name', { name });
    }

    if (hour < 15) {
        return __('Good afternoon, :name', { name });
    }

    if (hour < 19) {
        return __('Good evening, :name', { name });
    }

    return __('Good night, :name', { name });
}

export default function Dashboard({
    today,
    myDay,
    pendingActions,
    myTasks,
    glance,
    agenda,
    operations,
    academic,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const firstName = auth.user.name.split(' ')[0];

    const glanceStats = glance ? buildGlanceStats(glance) : [];

    return (
        <>
            <Head title={__('Dashboard')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={greeting(firstName)}
                    description={formatDate(today, {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                    })}
                />

                {glanceStats.length > 0 && (
                    <StatGroup columns={glanceStats.length >= 4 ? 4 : 3}>
                        {glanceStats.map((stat) => (
                            <Stat key={stat.label} {...stat} />
                        ))}
                    </StatGroup>
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="min-w-0 space-y-6 lg:col-span-2">
                        {pendingActions && (
                            <PendingActionsCard actions={pendingActions} />
                        )}
                        <AgendaCard agenda={agenda} today={today} />
                        {academic && <AcademicCard academic={academic} />}
                    </div>

                    <div className="min-w-0 space-y-6">
                        {myDay && (
                            <MyDayCard
                                myDay={myDay}
                                canOpenRequests={can(auth, 'personal.manage')}
                            />
                        )}
                        <MyTasksCard myTasks={myTasks} today={today} />
                        {operations && (
                            <OperationsCard
                                operations={operations}
                                today={today}
                            />
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

function buildGlanceStats(glance: DashboardGlance): {
    label: string;
    value: number;
    hint?: string;
    icon: ReactNode;
}[] {
    const stats = [];

    if (glance.activeEmployees !== null) {
        stats.push({
            label: __('Active Employees'),
            value: glance.activeEmployees,
            hint: __(':lecturers lecturers · :staff staff', {
                lecturers: glance.lecturers ?? 0,
                staff: glance.staff ?? 0,
            }),
            icon: <Users className="size-5" />,
        });
    }

    if (glance.onLeaveToday !== null) {
        stats.push({
            label: __('On Leave Today'),
            value: glance.onLeaveToday,
            icon: <Plane className="size-5" />,
        });
    }

    if (glance.ongoingResearch !== null) {
        stats.push({
            label: __('Ongoing Research'),
            value: glance.ongoingResearch,
            icon: <FlaskConical className="size-5" />,
        });
    }

    if (glance.publicationsThisYear !== null) {
        stats.push({
            label: __('Publications This Year'),
            value: glance.publicationsThisYear,
            icon: <BookOpenText className="size-5" />,
        });
    }

    return stats;
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: __('Dashboard'),
            href: dashboard(),
        },
    ],
};

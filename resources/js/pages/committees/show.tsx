import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    CalendarRange,
    ClipboardList,
    Crown,
    Pencil,
    Target,
    Trash2,
    UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import CommitteeController from '@/actions/App/Http/Controllers/CommitteeController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    formatPeriod,
    formatRupiah,
} from '@/pages/research/components/academic-utils';
import { index as committeesIndex } from '@/routes/committees';
import type {
    Auth,
    Committee,
    CommitteeEmployee,
    CommitteeOrganization,
} from '@/types';
import { CommitteeFormModal } from './components/committee-form-modal';
import {
    CommitteeStatusBadge,
    memberName,
    percent,
    ProgressBar,
} from './components/committee-utils';
import { DocumentsCard } from './components/documents-card';
import { FinanceSection, sumTotals } from './components/finance-section';
import { MembersCard } from './components/members-card';
import { ProgressReportsCard } from './components/progress-reports-card';
import { TasksCard } from './components/tasks-card';

type PageProps = {
    auth: Auth;
    committee: Committee;
    hasMeetings: boolean;
    employees: CommitteeEmployee[];
    organizations: CommitteeOrganization[];
};

const tabs = ['overview', 'members', 'tasks', 'finance', 'documents'] as const;

type Tab = (typeof tabs)[number];

function initialTab(): Tab {
    if (typeof window === 'undefined') {
        return 'overview';
    }

    const hash = window.location.hash.replace('#', '') as Tab;

    return tabs.includes(hash) ? hash : 'overview';
}

export default function CommitteeShow({
    committee,
    hasMeetings,
    employees,
    organizations,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'committee.manage');

    const [activeTab, setActiveTab] = useState<Tab>(initialTab);
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const members = committee.committee_members ?? [];
    const tasks = committee.committee_tasks ?? [];
    const budgets = committee.committee_budgets ?? [];
    const expenses = committee.committee_expenses ?? [];
    const documents = committee.committee_documents ?? [];
    const reports = committee.committee_progresses ?? [];

    const leaders = members.filter((member) => member.is_leader);
    const completedTasks = tasks.filter(
        (task) => task.status === 'completed',
    ).length;
    const totalBudgeted = budgets.reduce(
        (sum, budget) => sum + sumTotals(budget.committee_budget_items),
        0,
    );
    const totalSpent = expenses.reduce(
        (sum, expense) => sum + sumTotals(expense.committee_expense_items),
        0,
    );

    const tabLabels: Record<Tab, { label: string; count?: number }> = {
        overview: { label: __('Overview') },
        members: { label: __('Members'), count: members.length },
        tasks: { label: __('Tasks'), count: tasks.length },
        finance: {
            label: __('Budget & Expenses'),
            count: budgets.length + expenses.length,
        },
        documents: { label: __('Documents'), count: documents.length },
    };

    function selectTab(tab: Tab): void {
        setActiveTab(tab);
        window.history.replaceState(window.history.state, '', `#${tab}`);
    }

    function destroyCommittee(): void {
        router.delete(CommitteeController.destroy.url(committee.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    const details = [
        { label: __('Objective'), value: committee.objective },
        { label: __('Expected Outcome'), value: committee.expected_outcome },
        { label: __('Description'), value: committee.description },
    ];

    return (
        <>
            <Head
                title={__('Committee Detail: :name', { name: committee.name })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={committeesIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Committees')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <UsersRound className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {committee.name}
                            </h1>
                            <CommitteeStatusBadge status={committee.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="font-mono">{committee.code}</span>
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarRange className="size-3.5" />
                                {formatPeriod(
                                    committee.start_date,
                                    committee.end_date,
                                )}
                            </span>
                            {committee.chairman && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Crown className="size-3.5" />
                                    {committee.chairman.name}
                                </span>
                            )}
                            {committee.organization && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Building2 className="size-3.5" />
                                    {committee.organization.name}
                                </span>
                            )}
                        </div>
                    </div>
                    {mayManage && (
                        <div className="flex shrink-0 items-center gap-2">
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
                            <Button
                                variant="outline"
                                onClick={() => setDeleteOpen(true)}
                                disabled={hasMeetings}
                                title={
                                    hasMeetings
                                        ? __('Still has meetings')
                                        : undefined
                                }
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                                {__('Delete')}
                            </Button>
                        </div>
                    )}
                </div>

                <div className="border-b">
                    <nav
                        role="tablist"
                        aria-label={__('Committee sections')}
                        className="-mb-px flex gap-6 overflow-x-auto"
                    >
                        {tabs.map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                role="tab"
                                aria-selected={activeTab === tab}
                                onClick={() => selectTab(tab)}
                                className={cn(
                                    'inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
                                    activeTab === tab
                                        ? 'border-foreground text-foreground'
                                        : 'border-transparent text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {tabLabels[tab].label}
                                {tabLabels[tab].count !== undefined && (
                                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs text-muted-foreground tabular-nums">
                                        {tabLabels[tab].count}
                                    </span>
                                )}
                            </button>
                        ))}
                    </nav>
                </div>

                {activeTab === 'overview' && (
                    <div className="grid gap-6 lg:grid-cols-3">
                        <div className="space-y-6 lg:col-span-2">
                            <SectionCard
                                title={__('At a Glance')}
                                icon={<ClipboardList className="size-4" />}
                                flush
                            >
                                <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                                    <Metric
                                        label={__('Members')}
                                        value={members.length}
                                    />
                                    <Metric
                                        label={__('Tasks Done')}
                                        value={`${completedTasks} / ${tasks.length}`}
                                    />
                                    <Metric
                                        label={__('Budgeted')}
                                        value={formatRupiah(totalBudgeted)}
                                    />
                                    <Metric
                                        label={__('Spent')}
                                        value={formatRupiah(totalSpent)}
                                    />
                                </div>
                                {reports[0] && (
                                    <div className="border-t px-6 py-4">
                                        <p className="mb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                                            {__('Latest Reported Progress')}
                                        </p>
                                        <ProgressBar
                                            value={percent(
                                                reports[0].progress_percentage,
                                            )}
                                        />
                                    </div>
                                )}
                            </SectionCard>

                            <SectionCard
                                title={__('Purpose')}
                                icon={<Target className="size-4" />}
                            >
                                <dl className="space-y-4">
                                    {details.map((detail) => (
                                        <div
                                            key={detail.label}
                                            className="space-y-1"
                                        >
                                            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                                {detail.label}
                                            </dt>
                                            <dd className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                                {detail.value || '—'}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </SectionCard>

                            <ProgressReportsCard
                                committeeId={committee.id}
                                reports={reports}
                                mayManage={mayManage}
                            />
                        </div>

                        <div className="space-y-6">
                            <SectionCard
                                title={__('Leadership')}
                                icon={<Crown className="size-4" />}
                            >
                                <dl className="space-y-4 text-sm">
                                    <div className="space-y-1">
                                        <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            {__('Chairman')}
                                        </dt>
                                        <dd className="text-foreground">
                                            {committee.chairman?.name ?? '—'}
                                        </dd>
                                    </div>
                                    <div className="space-y-1">
                                        <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            {__('Leaders')}
                                        </dt>
                                        <dd className="text-foreground">
                                            {leaders.length === 0
                                                ? '—'
                                                : leaders.map((leader) => (
                                                      <p key={leader.id}>
                                                          {memberName(leader)}{' '}
                                                          <span className="text-muted-foreground">
                                                              · {leader.role}
                                                          </span>
                                                      </p>
                                                  ))}
                                        </dd>
                                    </div>
                                    <div className="space-y-1">
                                        <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            {__('Sponsoring Unit')}
                                        </dt>
                                        <dd className="text-foreground">
                                            {committee.organization?.name ??
                                                '—'}
                                        </dd>
                                    </div>
                                </dl>
                            </SectionCard>
                        </div>
                    </div>
                )}

                {activeTab === 'members' && (
                    <MembersCard
                        committeeId={committee.id}
                        members={members}
                        employees={employees}
                        mayManage={mayManage}
                    />
                )}

                {activeTab === 'tasks' && (
                    <TasksCard
                        committeeId={committee.id}
                        tasks={tasks}
                        members={members}
                        mayManage={mayManage}
                    />
                )}

                {activeTab === 'finance' && (
                    <FinanceSection
                        committeeId={committee.id}
                        budgets={budgets}
                        expenses={expenses}
                        mayManage={mayManage}
                    />
                )}

                {activeTab === 'documents' && (
                    <DocumentsCard
                        committeeId={committee.id}
                        documents={documents}
                        mayManage={mayManage}
                    />
                )}
            </div>

            <CommitteeFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                committee={committee}
                employees={employees}
                organizations={organizations}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Committee')}
                description={__(
                    'Delete the committee ":name" with its members, tasks, budgets, expenses and documents? This cannot be undone.',
                    { name: committee.name },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyCommittee}
            />
        </>
    );
}

CommitteeShow.layout = {
    breadcrumbs: [
        { title: __('Committees'), href: committeesIndex() },
        { title: __('Detail'), href: '' },
    ],
};

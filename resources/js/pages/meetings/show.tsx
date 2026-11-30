import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarClock,
    CalendarDays,
    Clock,
    ExternalLink,
    Globe,
    Info,
    Lock,
    MapPin,
    NotebookText,
    Pencil,
    Trash2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import MeetingController from '@/actions/App/Http/Controllers/MeetingController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as meetingsIndex } from '@/routes/meetings';
import type { AcademicPerson, Auth, Meeting } from '@/types';
import { ActionItemsSection } from './components/action-items-section';
import { DocumentsSection } from './components/documents-section';
import type { MeetingFormOptions } from './components/meeting-form-modal';
import { MeetingFormModal } from './components/meeting-form-modal';
import {
    formatTimeRange,
    MeetingStatusBadge,
    meetingTypeLabels,
} from './components/meeting-utils';
import { MinutesSection } from './components/minutes-section';
import {
    ExternalParticipantsCard,
    StaffParticipantsCard,
} from './components/participants-section';
import { RefreshmentsSection } from './components/refreshments-section';

type PageProps = MeetingFormOptions & {
    auth: Auth;
    meeting: Meeting;
    people: AcademicPerson[];
};

const tabs = [
    'overview',
    'participants',
    'minutes',
    'documents',
    'refreshments',
    'actions',
] as const;

type Tab = (typeof tabs)[number];

/** The tab named in the address, so links can open the page on a section. */
function initialTab(): Tab {
    if (typeof window === 'undefined') {
        return 'overview';
    }

    const requested = new URLSearchParams(window.location.search).get('tab');

    return tabs.includes(requested as Tab) ? (requested as Tab) : 'overview';
}

/** A labelled value in the details card. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="space-y-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="text-sm text-foreground">{children || '—'}</dd>
        </div>
    );
}

export default function MeetingShow({
    meeting,
    people,
    employees,
    rooms,
    committees,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'meeting.manage');

    const [activeTab, setActiveTab] = useState<Tab>(initialTab);
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const participants = meeting.meeting_participants ?? [];
    const guests = meeting.meeting_external_participants ?? [];
    const minutes = meeting.meeting_minutes ?? [];
    const documents = meeting.meeting_documents ?? [];
    const refreshments = meeting.meeting_refreshment_requests ?? [];
    const actions = meeting.meeting_action_items ?? [];

    const attendedCount = [...participants, ...guests].filter(
        (person) => person.attendance_status === 'attended',
    ).length;
    const openActions = actions.filter((action) =>
        ['open', 'in_progress'].includes(action.status),
    ).length;

    const tabLabels: Record<Tab, { label: string; count?: number }> = {
        overview: { label: __('Overview') },
        participants: {
            label: __('Participants'),
            count: participants.length + guests.length,
        },
        minutes: { label: __('Minutes'), count: minutes.length },
        documents: { label: __('Documents'), count: documents.length },
        refreshments: {
            label: __('Refreshments'),
            count: refreshments.length,
        },
        actions: { label: __('Action Items'), count: actions.length },
    };

    function selectTab(tab: Tab): void {
        setActiveTab(tab);

        const url = new URL(window.location.href);

        if (tab === 'overview') {
            url.searchParams.delete('tab');
        } else {
            url.searchParams.set('tab', tab);
        }

        window.history.replaceState(window.history.state, '', url);
    }

    function destroyMeeting(): void {
        router.delete(MeetingController.destroy.url(meeting.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    const hasRoom = meeting.meeting_type !== 'online';
    const hasLink = meeting.meeting_type !== 'offline';

    return (
        <>
            <Head
                title={__('Meeting Detail: :title', { title: meeting.title })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={meetingsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Meetings')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <CalendarClock className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {meeting.title}
                            </h1>
                            <MeetingStatusBadge status={meeting.status} />
                            <Badge variant="outline">
                                {__(meetingTypeLabels[meeting.meeting_type])}
                            </Badge>
                            {meeting.is_confidential && (
                                <Badge
                                    variant="outline"
                                    className="gap-1 border-rose-200 text-rose-700 dark:border-rose-900 dark:text-rose-400"
                                >
                                    <Lock className="size-3" />
                                    {__('Confidential')}
                                </Badge>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarDays className="size-3.5" />
                                {formatAttendanceDate(meeting.meeting_date, {
                                    dateStyle: 'full',
                                })}
                            </span>
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <Clock className="size-3.5" />
                                {formatTimeRange(
                                    meeting.start_time,
                                    meeting.end_time,
                                )}
                            </span>
                            {hasRoom && meeting.room && (
                                <span className="inline-flex items-center gap-1.5">
                                    <MapPin className="size-3.5" />
                                    {meeting.room.name}
                                </span>
                            )}
                            {hasLink && meeting.online_link && (
                                <a
                                    href={meeting.online_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
                                >
                                    <ExternalLink className="size-3.5" />
                                    {__('Join Meeting')}
                                </a>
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
                        aria-label={__('Meeting sections')}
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
                            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border shadow-xs sm:grid-cols-4">
                                <Metric
                                    label={__('Invited')}
                                    value={participants.length + guests.length}
                                />
                                <Metric
                                    label={__('Attended')}
                                    value={attendedCount}
                                />
                                <Metric
                                    label={__('Minutes')}
                                    value={minutes.length}
                                />
                                <Metric
                                    label={__('Open Actions')}
                                    value={openActions}
                                />
                            </div>

                            <SectionCard
                                title={__('Agenda')}
                                icon={<NotebookText className="size-4" />}
                            >
                                <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                    {meeting.agenda ||
                                        __('No agenda provided.')}
                                </p>
                            </SectionCard>
                        </div>

                        <SectionCard
                            title={__('Details')}
                            icon={<Info className="size-4" />}
                        >
                            <dl className="grid gap-5">
                                <Detail label={__('Chairperson')}>
                                    {meeting.chairman?.name}
                                </Detail>
                                <Detail label={__('Organizer')}>
                                    {meeting.organizer?.name}
                                </Detail>
                                <Detail label={__('Committee')}>
                                    {meeting.committee?.name}
                                </Detail>
                                {hasRoom && (
                                    <Detail label={__('Room')}>
                                        {meeting.room && (
                                            <span className="inline-flex items-center gap-1.5">
                                                {meeting.room.name}
                                                {meeting.room.code && (
                                                    <span className="font-mono text-xs text-muted-foreground">
                                                        {meeting.room.code}
                                                    </span>
                                                )}
                                            </span>
                                        )}
                                    </Detail>
                                )}
                                {hasLink && (
                                    <Detail label={__('Online Platform')}>
                                        {(meeting.online_platform ||
                                            meeting.online_link) && (
                                            <span className="space-y-0.5">
                                                <span className="flex items-center gap-1.5">
                                                    <Globe className="size-3.5 text-muted-foreground" />
                                                    {meeting.online_platform ||
                                                        __('Online')}
                                                </span>
                                                {meeting.online_link && (
                                                    <a
                                                        href={
                                                            meeting.online_link
                                                        }
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="block text-xs break-all text-primary hover:underline"
                                                    >
                                                        {meeting.online_link}
                                                    </a>
                                                )}
                                            </span>
                                        )}
                                    </Detail>
                                )}
                            </dl>
                        </SectionCard>
                    </div>
                )}

                {activeTab === 'participants' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <StaffParticipantsCard
                            meetingId={meeting.id}
                            participants={participants}
                            people={people}
                            mayManage={mayManage}
                        />
                        <ExternalParticipantsCard
                            meetingId={meeting.id}
                            guests={guests}
                            mayManage={mayManage}
                        />
                    </div>
                )}

                {activeTab === 'minutes' && (
                    <MinutesSection
                        meetingId={meeting.id}
                        minutes={minutes}
                        employees={employees}
                        mayManage={mayManage}
                    />
                )}

                {activeTab === 'documents' && (
                    <DocumentsSection
                        meetingId={meeting.id}
                        documents={documents}
                        employees={employees}
                        mayManage={mayManage}
                    />
                )}

                {activeTab === 'refreshments' && (
                    <RefreshmentsSection
                        meetingId={meeting.id}
                        requests={refreshments}
                        employees={employees}
                        defaultParticipantCount={
                            participants.length + guests.length
                        }
                        mayManage={mayManage}
                    />
                )}

                {activeTab === 'actions' && (
                    <ActionItemsSection
                        meetingId={meeting.id}
                        actions={actions}
                        employees={employees}
                        mayManage={mayManage}
                    />
                )}
            </div>

            <MeetingFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                meeting={meeting}
                options={{ employees, rooms, committees }}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Meeting')}
                description={__(
                    'Delete the meeting ":title" with its participants, minutes, documents, refreshments and action items? This cannot be undone.',
                    { title: meeting.title },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyMeeting}
            />
        </>
    );
}

MeetingShow.layout = {
    breadcrumbs: [
        { title: __('Meetings'), href: meetingsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

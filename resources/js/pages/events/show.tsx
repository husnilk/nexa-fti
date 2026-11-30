import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    CalendarRange,
    Clock,
    ExternalLink,
    FileText,
    Globe,
    MapPin,
    Pencil,
    Send,
    Target,
    Trash2,
    UserRound,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import EventController from '@/actions/App/Http/Controllers/EventController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as eventsIndex } from '@/routes/events';
import type { AcademicPerson, Auth, Event } from '@/types';
import { EventFormModal } from './components/event-form-modal';
import {
    deliveryModeLabels,
    EventStatusBadge,
    eventTypeLabels,
    formatDateTime,
    formatEventDates,
    formatEventTimes,
    staffOf,
    timeOfDay,
} from './components/event-utils';
import { RegistrationsCard } from './components/registrations-card';

type PageProps = {
    auth: Auth;
    event: Event;
    organizers: AcademicPerson[];
    people: AcademicPerson[];
};

/** A labelled value in a details card. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="space-y-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="text-sm break-words text-foreground">
                {children || '—'}
            </dd>
        </div>
    );
}

export default function EventShow({ event, organizers, people }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'event.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);

    const registrations = event.event_registrations ?? [];
    const organizer = staffOf(event.created_by);
    const publisher = staffOf(event.published_by);
    const times = formatEventTimes(event);
    const isOnsite = event.delivery_mode !== 'online';
    const isOnline = event.delivery_mode !== 'offline';

    function publish(): void {
        router.post(
            EventController.publish.url(event.id),
            {},
            {
                preserveScroll: true,
                onStart: () => setIsPublishing(true),
                onFinish: () => setIsPublishing(false),
            },
        );
    }

    function destroyEvent(): void {
        router.delete(EventController.destroy.url(event.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <>
            <Head title={__('Event Detail: :title', { title: event.title })} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={eventsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Events')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <CalendarDays className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {event.title}
                            </h1>
                            <EventStatusBadge status={event.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarRange className="size-3.5" />
                                {formatEventDates(event)}
                            </span>
                            {times && (
                                <span className="inline-flex items-center gap-1.5 tabular-nums">
                                    <Clock className="size-3.5" />
                                    {times}
                                </span>
                            )}
                            {isOnsite && event.venue && (
                                <span className="inline-flex items-center gap-1.5">
                                    <MapPin className="size-3.5" />
                                    {event.venue}
                                </span>
                            )}
                            {isOnline && event.online_platform && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Globe className="size-3.5" />
                                    {event.online_platform}
                                </span>
                            )}
                        </div>
                    </div>
                    {mayManage && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {event.status === 'draft' && (
                                <Button
                                    onClick={publish}
                                    disabled={isPublishing}
                                    className="cursor-pointer gap-2"
                                >
                                    <Send className="size-4" />
                                    {__('Publish')}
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

                {event.banner_image && (
                    <img
                        src={event.banner_image}
                        alt={event.title}
                        className="h-56 w-full rounded-xl border object-cover"
                    />
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Schedule')}
                            icon={<CalendarRange className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                                <Metric
                                    label={__('Start')}
                                    value={[
                                        formatAttendanceDate(event.start_date),
                                        timeOfDay(event.start_time),
                                    ]
                                        .filter(Boolean)
                                        .join(' ')}
                                />
                                <Metric
                                    label={__('End')}
                                    value={[
                                        formatAttendanceDate(event.end_date),
                                        timeOfDay(event.end_time),
                                    ]
                                        .filter(Boolean)
                                        .join(' ')}
                                />
                                <Metric
                                    label={__('Registration Deadline')}
                                    value={formatDateTime(
                                        event.registration_deadline,
                                    )}
                                />
                                <Metric
                                    label={__('Quota')}
                                    value={event.quota ?? __('No limit')}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Description')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {event.description ||
                                    __('No description provided.')}
                            </p>
                        </SectionCard>

                        {event.objectives && (
                            <SectionCard
                                title={__('Objectives & Outcomes')}
                                icon={<Target className="size-4" />}
                            >
                                <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                    {event.objectives}
                                </p>
                            </SectionCard>
                        )}
                    </div>

                    <div className="space-y-6">
                        <SectionCard
                            title={__('Venue & Platform')}
                            icon={<MapPin className="size-4" />}
                        >
                            <dl className="grid gap-5">
                                <Detail label={__('Event Type')}>
                                    {__(eventTypeLabels[event.event_type])}
                                </Detail>
                                <Detail label={__('Delivery Mode')}>
                                    {__(
                                        deliveryModeLabels[event.delivery_mode],
                                    )}
                                </Detail>
                                {isOnsite && (
                                    <Detail label={__('Venue')}>
                                        {event.venue}
                                    </Detail>
                                )}
                                {isOnline && (
                                    <>
                                        <Detail label={__('Platform')}>
                                            {event.online_platform}
                                        </Detail>
                                        <Detail label={__('Meeting Link')}>
                                            {event.online_link && (
                                                <a
                                                    href={event.online_link}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1.5 break-all text-primary hover:underline"
                                                >
                                                    <ExternalLink className="size-3.5 shrink-0" />
                                                    {event.online_link}
                                                </a>
                                            )}
                                        </Detail>
                                    </>
                                )}
                                <Detail label={__('Event Code / Slug')}>
                                    <span className="font-mono">
                                        {event.slug}
                                    </span>
                                </Detail>
                            </dl>
                        </SectionCard>

                        <SectionCard
                            title={__('Event Organizer')}
                            icon={<UserRound className="size-4" />}
                        >
                            <dl className="grid gap-5">
                                <Detail label={__('Organizer')}>
                                    {organizer && (
                                        <>
                                            {organizer.name}
                                            {organizer.emp_number && (
                                                <span className="block font-mono text-xs text-muted-foreground">
                                                    {organizer.emp_number}
                                                </span>
                                            )}
                                        </>
                                    )}
                                </Detail>
                                {event.published_at && (
                                    <Detail label={__('Published By')}>
                                        {publisher?.name ?? '—'}
                                        <span className="block text-xs text-muted-foreground">
                                            {formatDateTime(event.published_at)}
                                        </span>
                                    </Detail>
                                )}
                            </dl>
                        </SectionCard>
                    </div>
                </div>

                <RegistrationsCard
                    eventId={event.id}
                    quota={event.quota}
                    registrations={registrations}
                    people={people}
                    mayManage={mayManage}
                />
            </div>

            <EventFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                event={event}
                organizers={organizers}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Event')}
                description={__(
                    'Delete the event ":title" with its participants and records? This cannot be undone.',
                    { title: event.title },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyEvent}
            />
        </>
    );
}

EventShow.layout = {
    breadcrumbs: [
        { title: __('Events'), href: eventsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

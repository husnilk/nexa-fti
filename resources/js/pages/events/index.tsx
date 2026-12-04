import { Head, router, usePage } from '@inertiajs/react';
import {
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    Eye,
    FilePen,
    MoreHorizontal,
    Pencil,
    Plus,
    Send,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import EventController from '@/actions/App/Http/Controllers/EventController';
import type { Paginated } from '@/components/management-ui';
import {
    EmptyState,
    PageHeader,
    PaginationFooter,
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useDebounce } from '@/hooks/use-debounce';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as eventsIndex, show as eventShow } from '@/routes/events';
import type { AcademicPerson, Auth, Event } from '@/types';
import { EventFormModal } from './components/event-form-modal';
import {
    deliveryModeLabels,
    eventLocation,
    EventStatusBadge,
    eventStatusLabels,
    eventStatuses,
    eventTypeLabels,
    eventTypes,
    formatEventDates,
    formatEventTimes,
} from './components/event-utils';

type PageProps = {
    auth: Auth;
    events: Paginated<Event>;
    summary: {
        total: number;
        draft: number;
        published: number;
        upcoming: number;
    };
    organizers: AcademicPerson[];
    perPageOptions: number[];
    filters: { search: string; status: string; type: string; per_page: number };
};

export default function EventIndex({
    events,
    summary,
    organizers,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'event.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';
    const type = filters.type || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Event | null>(null);
    const [deleting, setDeleting] = useState<Event | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            eventsIndex(),
            {
                search: next.search || undefined,
                status:
                    next.status && next.status !== 'all'
                        ? next.status
                        : undefined,
                type: next.type && next.type !== 'all' ? next.type : undefined,
                per_page: next.per_page,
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

    function openForm(event: Event | null): void {
        setEditing(event);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function publish(event: Event): void {
        router.post(
            EventController.publish.url(event.id),
            {},
            {
                preserveScroll: true,
            },
        );
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(EventController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    const isFiltered =
        currentSearch !== '' || status !== 'all' || type !== 'all';

    return (
        <>
            <Head title={__('Events')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Events')}
                    description={__(
                        'Seminars, workshops and other faculty events, with their schedule and participants.',
                    )}
                    icon={<CalendarDays />}
                    actions={
                        mayManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Event')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Events')}
                        icon={<CalendarDays className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Drafts')}
                        icon={<FilePen className="size-5" />}
                        value={summary.draft}
                        hint={__('Not published yet')}
                    />
                    <Stat
                        label={__('Published')}
                        icon={<CalendarCheck className="size-5" />}
                        value={summary.published}
                        hint={__('Including ongoing')}
                    />
                    <Stat
                        label={__('Upcoming')}
                        icon={<CalendarClock className="size-5" />}
                        value={summary.upcoming}
                        hint={__('Published and not over')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search title, code, venue or platform...',
                                )}
                            />
                            <div className="flex flex-wrap items-center gap-2">
                                <Select
                                    value={type}
                                    onValueChange={(value) =>
                                        applyFilters({ type: value })
                                    }
                                >
                                    <SelectTrigger
                                        className="w-40 bg-background"
                                        aria-label={__('Event Type')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Types')}
                                        </SelectItem>
                                        {eventTypes.map((option) => (
                                            <SelectItem
                                                key={option}
                                                value={option}
                                            >
                                                {__(eventTypeLabels[option])}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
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
                                        {eventStatuses.map((option) => (
                                            <SelectItem
                                                key={option}
                                                value={option}
                                            >
                                                {__(eventStatusLabels[option])}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={events}
                            perPage={filters.per_page}
                            perPageOptions={perPageOptions}
                            onPerPageChange={(per_page) =>
                                applyFilters({ per_page })
                            }
                        />
                    }
                >
                    <table className="w-full min-w-[960px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Event')}</th>
                                <th className="px-6 py-3">{__('Schedule')}</th>
                                <th className="px-6 py-3">{__('Location')}</th>
                                <th className="w-32 px-6 py-3 text-right">
                                    {__('Participants')}
                                </th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {events.data.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <CalendarDays className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No events match the filters',
                                                      )
                                                    : __('No events found.')
                                            }
                                            action={
                                                mayManage &&
                                                !isFiltered && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Event')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                events.data.map((event) => {
                                    const times = formatEventTimes(event);
                                    const location = eventLocation(event);

                                    return (
                                        <tr
                                            key={event.id}
                                            onClick={() =>
                                                router.visit(
                                                    eventShow.url(event.id),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td className="max-w-96 px-6 py-4">
                                                <p className="line-clamp-2 font-medium text-foreground">
                                                    {event.title}
                                                </p>
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {__(
                                                        eventTypeLabels[
                                                            event.event_type
                                                        ],
                                                    )}{' '}
                                                    ·{' '}
                                                    <span className="font-mono">
                                                        {event.slug}
                                                    </span>
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap tabular-nums">
                                                <p className="text-foreground">
                                                    {formatEventDates(event)}
                                                </p>
                                                {times && (
                                                    <p className="text-xs text-muted-foreground">
                                                        {times}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="max-w-64 px-6 py-4">
                                                <p className="text-foreground">
                                                    {__(
                                                        deliveryModeLabels[
                                                            event.delivery_mode
                                                        ],
                                                    )}
                                                </p>
                                                {location && (
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {location}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                                {event.event_registrations_count ??
                                                    0}
                                                {event.quota !== null && (
                                                    <span className="text-muted-foreground">
                                                        {' '}
                                                        / {event.quota}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <EventStatusBadge
                                                    status={event.status}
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
                                                            className="w-48"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    router.visit(
                                                                        eventShow.url(
                                                                            event.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {mayManage && (
                                                                <>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            openForm(
                                                                                event,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                        {__(
                                                                            'Edit',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    {event.status ===
                                                                        'draft' && (
                                                                        <DropdownMenuItem
                                                                            onSelect={() =>
                                                                                publish(
                                                                                    event,
                                                                                )
                                                                            }
                                                                            className="cursor-pointer"
                                                                        >
                                                                            <Send className="size-4" />
                                                                            {__(
                                                                                'Publish',
                                                                            )}
                                                                        </DropdownMenuItem>
                                                                    )}
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            setDeleting(
                                                                                event,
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

            <EventFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                event={editing}
                organizers={organizers}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Event')}
                description={__(
                    'Delete the event ":title" with its participants and records? This cannot be undone.',
                    { title: deleting?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

EventIndex.layout = {
    breadcrumbs: [{ title: __('Events'), href: eventsIndex() }],
};

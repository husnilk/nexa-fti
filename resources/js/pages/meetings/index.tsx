import { Head, router, usePage } from '@inertiajs/react';
import {
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    CircleCheck,
    Eye,
    Globe,
    Lock,
    MapPin,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import MeetingController from '@/actions/App/Http/Controllers/MeetingController';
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
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as meetingsIndex,
    show as meetingsShow,
} from '@/routes/meetings';
import type { Auth, Meeting } from '@/types';
import type { MeetingFormOptions } from './components/meeting-form-modal';
import { MeetingFormModal } from './components/meeting-form-modal';
import {
    formatTimeRange,
    keysOf,
    MeetingStatusBadge,
    meetingStatusLabels,
    meetingTypeLabels,
} from './components/meeting-utils';

type PageProps = MeetingFormOptions & {
    auth: Auth;
    meetings: Paginated<Meeting>;
    summary: {
        total: number;
        today: number;
        upcoming: number;
        completed: number;
    };
    perPageOptions: number[];
    filters: { search: string; status: string; type: string; per_page: number };
};

/** Where a meeting happens: its room, its platform, or both. */
function MeetingPlace({ meeting }: { meeting: Meeting }) {
    const online = meeting.online_platform || __('Online');
    const room = meeting.room?.name ?? __('Room to be decided');

    return (
        <div className="space-y-0.5 text-xs text-muted-foreground">
            {meeting.meeting_type !== 'online' && (
                <p className="flex items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0" />
                    <span className="truncate">{room}</span>
                </p>
            )}
            {meeting.meeting_type !== 'offline' && (
                <p className="flex items-center gap-1.5">
                    <Globe className="size-3.5 shrink-0" />
                    <span className="truncate">{online}</span>
                </p>
            )}
        </div>
    );
}

export default function MeetingIndex({
    meetings,
    summary,
    employees,
    rooms,
    committees,
    perPageOptions,
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'meeting.manage');

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';
    const status = filters.status || 'all';
    const type = filters.type || 'all';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Meeting | null>(null);
    const [deleting, setDeleting] = useState<Meeting | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    /** Reload the list with changed filters, back on the first page. */
    function applyFilters(changes: Partial<PageProps['filters']>): void {
        const next = { ...filters, search: currentSearch, ...changes };

        router.get(
            meetingsIndex(),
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

    function openForm(meeting: Meeting | null): void {
        setEditing(meeting);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(MeetingController.destroy.url(deleting.id), {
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
            <Head title={__('Meetings')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Meetings')}
                    description={__(
                        'Faculty and committee meetings, who attends them and what was decided.',
                    )}
                    icon={<CalendarClock />}
                    actions={
                        mayManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Meeting')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Meetings')}
                        icon={<CalendarClock className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Today')}
                        icon={<CalendarDays className="size-5" />}
                        value={summary.today}
                        hint={__('Not cancelled')}
                    />
                    <Stat
                        label={__('Upcoming')}
                        icon={<CalendarCheck className="size-5" />}
                        value={summary.upcoming}
                        hint={__('Scheduled after today')}
                    />
                    <Stat
                        label={__('Completed')}
                        icon={<CircleCheck className="size-5" />}
                        value={summary.completed}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search title, agenda or committee...',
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
                                        className="w-36 bg-background"
                                        aria-label={__('Meeting Type')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Types')}
                                        </SelectItem>
                                        {keysOf(meetingTypeLabels).map(
                                            (option) => (
                                                <SelectItem
                                                    key={option}
                                                    value={option}
                                                >
                                                    {__(
                                                        meetingTypeLabels[
                                                            option
                                                        ],
                                                    )}
                                                </SelectItem>
                                            ),
                                        )}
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
                                        {keysOf(meetingStatusLabels).map(
                                            (option) => (
                                                <SelectItem
                                                    key={option}
                                                    value={option}
                                                >
                                                    {__(
                                                        meetingStatusLabels[
                                                            option
                                                        ],
                                                    )}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>
                        </>
                    }
                    footer={
                        <PaginationFooter
                            page={meetings}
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
                                <th className="px-6 py-3">{__('Meeting')}</th>
                                <th className="px-6 py-3">{__('Schedule')}</th>
                                <th className="px-6 py-3">{__('Location')}</th>
                                <th className="px-6 py-3">
                                    {__('Chairperson')}
                                </th>
                                <th className="w-28 px-6 py-3 text-right">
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
                            {meetings.data.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={
                                                <CalendarClock className="size-6" />
                                            }
                                            title={
                                                isFiltered
                                                    ? __(
                                                          'No meetings match the filters',
                                                      )
                                                    : __('No meetings found.')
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
                                                        {__('Add Meeting')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                meetings.data.map((meeting) => (
                                    <tr
                                        key={meeting.id}
                                        onClick={() =>
                                            router.visit(
                                                meetingsShow.url(meeting.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="max-w-96 px-6 py-4">
                                            <p className="flex items-center gap-1.5 font-medium text-foreground">
                                                <span className="line-clamp-2">
                                                    {meeting.title}
                                                </span>
                                                {meeting.is_confidential && (
                                                    <Lock
                                                        className="size-3.5 shrink-0 text-muted-foreground"
                                                        aria-label={__(
                                                            'Confidential',
                                                        )}
                                                    />
                                                )}
                                            </p>
                                            {meeting.committee && (
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {meeting.committee.name}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap tabular-nums">
                                            <p className="text-foreground">
                                                {formatAttendanceDate(
                                                    meeting.meeting_date,
                                                )}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {formatTimeRange(
                                                    meeting.start_time,
                                                    meeting.end_time,
                                                )}
                                            </p>
                                        </td>
                                        <td className="max-w-56 px-6 py-4">
                                            <MeetingPlace meeting={meeting} />
                                        </td>
                                        <td className="px-6 py-4 text-muted-foreground">
                                            {meeting.chairman?.name ?? '—'}
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {(meeting.meeting_participants_count ??
                                                0) +
                                                (meeting.meeting_external_participants_count ??
                                                    0)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <MeetingStatusBadge
                                                status={meeting.status}
                                            />
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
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
                                                                    meetingsShow.url(
                                                                        meeting.id,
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
                                                                            meeting,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer"
                                                                >
                                                                    <Pencil className="size-4" />
                                                                    {__('Edit')}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setDeleting(
                                                                            meeting,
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
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <MeetingFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                meeting={editing}
                options={{ employees, rooms, committees }}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Meeting')}
                description={__(
                    'Delete the meeting ":title" with its participants, minutes, documents, refreshments and action items? This cannot be undone.',
                    { title: deleting?.title ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

MeetingIndex.layout = {
    breadcrumbs: [{ title: __('Meetings'), href: meetingsIndex() }],
};

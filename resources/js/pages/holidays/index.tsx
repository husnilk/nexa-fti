import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarClock,
    CalendarDays,
    CalendarOff,
    Eye,
    MoreHorizontal,
    PartyPopper,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import HolidayController from '@/actions/App/Http/Controllers/Hr/HolidayController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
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
import { cn } from '@/lib/utils';
import {
    dateOf,
    formatAttendanceDate,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as attendanceIndex } from '@/routes/employee-attendances';
import { index as holidaysIndex, show as holidayShow } from '@/routes/holidays';
import type { Auth } from '@/types';
import type { Holiday } from '@/types/hr';
import { HolidayFormModal } from './components/holiday-form-modal';
import { daysFromToday, HolidayTiming } from './components/holiday-timing';

type PageProps = {
    auth: Auth;
    holidays: Holiday[];
    filters: {
        search?: string | null;
        year?: string | number | null;
    };
};

export default function HolidaysIndex({ holidays = [], filters }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = can(auth, 'hr.manage');
    const currentYear = new Date().getFullYear();

    const [search, setSearch] = useState(filters.search || '');
    const [year, setYear] = useState(String(filters.year ?? currentYear));
    const debouncedSearch = useDebounce(search, 400);
    const isFirstRender = useRef(true);

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Holiday | null>(null);
    const [deleting, setDeleting] = useState<Holiday | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;

            return;
        }

        router.get(
            holidaysIndex.url(),
            { search: debouncedSearch || undefined, year },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }, [debouncedSearch, year]);

    const years = Array.from(
        new Set([
            currentYear - 2,
            currentYear - 1,
            currentYear,
            currentYear + 1,
            currentYear + 2,
            Number(year),
        ]),
    ).sort();
    const today = todayString();
    const upcoming = holidays.filter(
        (holiday) => dateOf(holiday.date) >= today,
    );
    const next = upcoming[0];

    function openForm(holiday: Holiday | null): void {
        setEditing(holiday);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(HolidayController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeleting(null),
        });
    }

    return (
        <>
            <Head title={__('Holidays')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Holidays')}
                    description={__(
                        'Manage company holidays and non-working days',
                    )}
                    actions={
                        canManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Holiday')}
                            </Button>
                        )
                    }
                >
                    <Link
                        href={attendanceIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Attendance')}
                    </Link>
                </PageHeader>

                <StatGroup>
                    <Stat
                        label={__('Holidays in :year', { year })}
                        icon={<CalendarOff className="size-5" />}
                        value={holidays.length}
                    />
                    <Stat
                        label={__('Upcoming')}
                        icon={<CalendarClock className="size-5" />}
                        value={upcoming.length}
                        hint={__('From today onwards')}
                    />
                    <Stat
                        label={__('Next Holiday')}
                        icon={<PartyPopper className="size-5" />}
                        value={
                            <span className="text-base">
                                {next
                                    ? formatAttendanceDate(next.date, {
                                          day: 'numeric',
                                          month: 'long',
                                      })
                                    : '—'}
                            </span>
                        }
                        hint={next?.name}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search holidays...')}
                            />
                            <Select value={year} onValueChange={setYear}>
                                <SelectTrigger
                                    className="w-32 bg-background"
                                    aria-label={__('Year')}
                                >
                                    <CalendarDays className="size-4 text-muted-foreground" />
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {years.map((option) => (
                                        <SelectItem
                                            key={option}
                                            value={String(option)}
                                        >
                                            {option}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        holidays.length > 0 &&
                        __('Showing :count holidays in :year', {
                            count: holidays.length,
                            year,
                        })
                    }
                >
                    <table className="w-full min-w-[640px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="w-56 px-6 py-3">{__('Date')}</th>
                                <th className="px-6 py-3">
                                    {__('Holiday Name')}
                                </th>
                                <th className="w-40 px-6 py-3">{__('When')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {holidays.length === 0 ? (
                                <tr>
                                    <td colSpan={4}>
                                        <EmptyState
                                            icon={
                                                <CalendarOff className="size-6" />
                                            }
                                            title={
                                                search
                                                    ? __(
                                                          'No holidays match your search',
                                                      )
                                                    : __(
                                                          'No holidays found for this year.',
                                                      )
                                            }
                                            action={
                                                canManage &&
                                                !search && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__('Add Holiday')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                holidays.map((holiday) => {
                                    const isPast =
                                        daysFromToday(holiday.date) < 0;

                                    return (
                                        <tr
                                            key={holiday.id}
                                            onClick={() =>
                                                router.visit(
                                                    holidayShow.url(holiday.id),
                                                )
                                            }
                                            className={tableRowClass}
                                        >
                                            <td
                                                className={cn(
                                                    'px-6 py-4 whitespace-nowrap tabular-nums',
                                                    isPast
                                                        ? 'text-muted-foreground'
                                                        : 'text-foreground',
                                                )}
                                            >
                                                {formatAttendanceDate(
                                                    holiday.date,
                                                    {
                                                        weekday: 'short',
                                                        day: 'numeric',
                                                        month: 'short',
                                                        year: 'numeric',
                                                    },
                                                )}
                                            </td>
                                            <td
                                                className={cn(
                                                    'px-6 py-4 font-medium',
                                                    isPast
                                                        ? 'text-muted-foreground'
                                                        : 'text-foreground',
                                                )}
                                            >
                                                {holiday.name}
                                                {holiday.is_collective_leave && (
                                                    <Badge
                                                        variant="outline"
                                                        className="ml-2 font-normal"
                                                    >
                                                        {__('Cuti Bersama')}
                                                    </Badge>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <HolidayTiming
                                                    date={holiday.date}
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
                                                            className="w-44"
                                                        >
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    router.visit(
                                                                        holidayShow.url(
                                                                            holiday.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </DropdownMenuItem>
                                                            {canManage && (
                                                                <>
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            openForm(
                                                                                holiday,
                                                                            )
                                                                        }
                                                                        className="cursor-pointer"
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                        {__(
                                                                            'Edit',
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            setDeleting(
                                                                                holiday,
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

            <HolidayFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                holiday={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Holiday')}
                description={__(
                    'Delete the holiday ":name" on :date? This cannot be undone.',
                    {
                        name: deleting?.name ?? '',
                        date: deleting
                            ? formatAttendanceDate(deleting.date)
                            : '',
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

HolidaysIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Attendance'), href: attendanceIndex() },
        { title: __('Holidays'), href: holidaysIndex() },
    ],
};

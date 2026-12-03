import { Head, router } from '@inertiajs/react';
import {
    CalendarCheck,
    ChevronRight,
    Plane,
    Timer,
    UserCheck,
    UserX,
} from 'lucide-react';
import { useState } from 'react';
import {
    PageHeader,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
} from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { AttendanceStatusBadge } from '@/pages/employee-attendances/components/attendance-status-badge';
import {
    dateOf,
    formatAttendanceDate,
    formatDuration,
    parseLocalDate,
    timeOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import {
    MonthInput,
    monthLabel,
} from '@/pages/employee-attendances/components/month-input';
import { index as myAttendancesIndex } from '@/routes/my-attendances';
import type { EmployeeAttendance } from '@/types/hr';
import {
    AttendanceDetailDialog,
    workedMinutes,
} from './components/attendance-detail-dialog';

type PageProps = {
    attendances: EmployeeAttendance[];
    holidays: { date: string; name: string; is_collective_leave: boolean }[];
    employee: { id: string; name: string; emp_number: string };
    filters: { month: string };
};

/**
 * The signed-in employee's attendance for a month, one row per day. A day
 * with a record opens its details in a modal.
 */
export default function MyAttendanceIndex({
    attendances = [],
    holidays = [],
    employee,
    filters,
}: PageProps) {
    const [selected, setSelected] = useState<EmployeeAttendance | null>(null);
    const month = filters.month;
    const today = todayString();

    function changeMonth(newMonth: string): void {
        router.get(
            myAttendancesIndex.url(),
            { month: newMonth },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }

    const [year, monthNumber] = month.split('-').map(Number);
    const daysInMonth = new Date(year, monthNumber, 0).getDate();
    const dates = Array.from(
        { length: daysInMonth },
        (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`,
    );
    const recordsByDate = new Map(
        attendances.map((record) => [dateOf(record.date), record]),
    );
    const holidaysByDate = new Map(
        holidays.map((holiday) => [dateOf(holiday.date), holiday.name]),
    );
    const countOf = (status: EmployeeAttendance['status']): number =>
        attendances.filter((record) => record.status === status).length;
    const totalWorked = attendances.reduce(
        (sum, record) => sum + (workedMinutes(record) ?? 0),
        0,
    );

    return (
        <>
            <Head title={__('My Attendance')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<CalendarCheck />}
                    title={__('My Attendance')}
                    description={__(
                        'Your daily attendance for :month. Select a day to see its details.',
                        { month: monthLabel(month) },
                    )}
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Presents')}
                        icon={<UserCheck className="size-5" />}
                        value={countOf('present')}
                        hint={__('Worked :duration', {
                            duration: formatDuration(totalWorked),
                        })}
                    />
                    <Stat
                        label={__('Absents')}
                        icon={<UserX className="size-5" />}
                        value={countOf('absent')}
                    />
                    <Stat
                        label={__('Leaves')}
                        icon={<Plane className="size-5" />}
                        value={countOf('leave')}
                    />
                    <Stat
                        label={__('Overtime')}
                        icon={<Timer className="size-5" />}
                        value={countOf('overtime')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <p className="text-sm font-medium text-foreground">
                                {monthLabel(month)}
                                <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
                                    {employee.emp_number}
                                </span>
                            </p>
                            <MonthInput value={month} onChange={changeMonth} />
                        </>
                    }
                    footer={__(':count of :days days recorded', {
                        count: attendances.length,
                        days: daysInMonth,
                    })}
                >
                    <table className="w-full min-w-[760px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="w-56 px-6 py-3">{__('Date')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="px-6 py-3">{__('Check In')}</th>
                                <th className="px-6 py-3">{__('Check Out')}</th>
                                <th className="px-6 py-3">{__('Worked')}</th>
                                <th className="px-6 py-3">{__('Notes')}</th>
                                <th className="w-12 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {dates.map((date) => {
                                const record = recordsByDate.get(date);
                                const holiday = holidaysByDate.get(date);
                                const day = parseLocalDate(date).getDay();
                                const isDayOff =
                                    day === 0 || day === 6 || !!holiday;
                                const isToday = date === today;

                                return (
                                    <tr
                                        key={date}
                                        onClick={
                                            record
                                                ? () => setSelected(record)
                                                : undefined
                                        }
                                        className={cn(
                                            'transition-colors',
                                            record &&
                                                'group cursor-pointer hover:bg-muted/50',
                                            isDayOff &&
                                                !record &&
                                                'bg-muted/30',
                                            isToday && 'bg-primary/5',
                                        )}
                                    >
                                        <td className="px-6 py-3 whitespace-nowrap">
                                            <p
                                                className={cn(
                                                    'tabular-nums',
                                                    isDayOff
                                                        ? 'text-muted-foreground'
                                                        : 'font-medium text-foreground',
                                                )}
                                            >
                                                {formatAttendanceDate(date, {
                                                    weekday: 'short',
                                                    day: '2-digit',
                                                    month: 'short',
                                                })}
                                                {isToday && (
                                                    <span className="ml-2 text-xs font-medium text-primary">
                                                        {__('Today')}
                                                    </span>
                                                )}
                                            </p>
                                            {holiday && (
                                                <p className="max-w-52 truncate text-xs text-amber-700 dark:text-amber-400">
                                                    {holiday}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-6 py-3">
                                            <AttendanceStatusBadge
                                                status={
                                                    record?.status ??
                                                    'not_logged'
                                                }
                                            />
                                        </td>
                                        <td className="px-6 py-3 font-mono text-foreground tabular-nums">
                                            {timeOf(record?.check_in ?? null) ||
                                                '—'}
                                        </td>
                                        <td className="px-6 py-3 font-mono text-foreground tabular-nums">
                                            {timeOf(
                                                record?.check_out ?? null,
                                            ) || '—'}
                                        </td>
                                        <td className="px-6 py-3 font-mono text-muted-foreground tabular-nums">
                                            {record
                                                ? formatDuration(
                                                      workedMinutes(record),
                                                  )
                                                : '—'}
                                        </td>
                                        <td
                                            className="max-w-xs truncate px-6 py-3 text-muted-foreground"
                                            title={record?.notes ?? ''}
                                        >
                                            {record?.notes || '—'}
                                        </td>
                                        <td className="px-6 py-3 text-right">
                                            {record && (
                                                <ChevronRight className="ml-auto size-4 text-muted-foreground/60 transition-colors group-hover:text-foreground" />
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <AttendanceDetailDialog
                attendance={selected}
                holiday={
                    selected ? holidaysByDate.get(dateOf(selected.date)) : null
                }
                onOpenChange={(open) => !open && setSelected(null)}
            />
        </>
    );
}

MyAttendanceIndex.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('My Attendance'), href: myAttendancesIndex() },
    ],
};

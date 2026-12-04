import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Plane, Timer, UserCheck, UserX } from 'lucide-react';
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
import {
    index as attendanceIndex,
    show as attendanceShow,
} from '@/routes/employee-attendances';
import {
    index as reportIndex,
    show as reportShow,
} from '@/routes/employee-attendances/reports';
import type { EmployeeAttendance } from '@/types/hr';
import { AttendanceStatusBadge } from '../components/attendance-status-badge';
import {
    dateOf,
    formatAttendanceDate,
    parseLocalDate,
    timeOf,
} from '../components/attendance-utils';
import { MonthInput, monthLabel } from '../components/month-input';

type PageProps = {
    employee: { id: string; name: string; emp_number: string };
    attendances: EmployeeAttendance[];
    filters: { month: string };
};

export default function ReportShow({
    employee,
    attendances = [],
    filters,
}: PageProps) {
    const [month, setMonth] = useState(filters.month);

    function changeMonth(newMonth: string): void {
        setMonth(newMonth);
        router.get(
            reportShow.url({ employee: employee.id }),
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
    const countOf = (status: EmployeeAttendance['status']): number =>
        attendances.filter((record) => record.status === status).length;

    return (
        <>
            <Head
                title={__('Attendance Details - :name', {
                    name: employee.name,
                })}
            />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={employee.name}
                    description={__(
                        'Daily attendance sheet for :month (Emp #: :number)',
                        {
                            month: monthLabel(month),
                            number: employee.emp_number,
                        },
                    )}
                >
                    <Link
                        href={reportIndex.url({ query: { month } })}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Monthly Report')}
                    </Link>
                </PageHeader>

                <StatGroup columns={4}>
                    <Stat
                        label={__('Presents')}
                        icon={<UserCheck className="size-5" />}
                        value={countOf('present')}
                        hint={__(':count of :days days logged', {
                            count: attendances.length,
                            days: daysInMonth,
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
                            </p>
                            <MonthInput value={month} onChange={changeMonth} />
                        </>
                    }
                >
                    <table className="w-full min-w-[820px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="w-48 px-6 py-3">{__('Date')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="px-6 py-3">{__('Check In')}</th>
                                <th className="px-6 py-3">{__('Check Out')}</th>
                                <th className="px-6 py-3">
                                    {__('Break Duration')}
                                </th>
                                <th className="px-6 py-3">{__('Notes')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {dates.map((date) => {
                                const record = recordsByDate.get(date);
                                const day = parseLocalDate(date).getDay();
                                const isWeekend = day === 0 || day === 6;

                                return (
                                    <tr
                                        key={date}
                                        onClick={
                                            record
                                                ? () =>
                                                      router.visit(
                                                          attendanceShow.url(
                                                              record.id,
                                                          ),
                                                      )
                                                : undefined
                                        }
                                        className={cn(
                                            'transition-colors',
                                            record &&
                                                'group cursor-pointer hover:bg-muted/50',
                                            isWeekend &&
                                                !record &&
                                                'bg-muted/30',
                                        )}
                                    >
                                        <td
                                            className={cn(
                                                'px-6 py-3 whitespace-nowrap tabular-nums',
                                                isWeekend
                                                    ? 'text-muted-foreground'
                                                    : 'font-medium text-foreground',
                                            )}
                                        >
                                            {formatAttendanceDate(date, {
                                                weekday: 'short',
                                                day: '2-digit',
                                                month: 'short',
                                            })}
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
                                            {record?.break_in &&
                                            record.break_out
                                                ? `${timeOf(record.break_in)}–${timeOf(record.break_out)}`
                                                : '—'}
                                        </td>
                                        <td
                                            className="max-w-xs truncate px-6 py-3 text-muted-foreground"
                                            title={record?.notes ?? ''}
                                        >
                                            {record?.notes || '—'}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </TableCard>
            </div>
        </>
    );
}

ReportShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Attendance'), href: attendanceIndex() },
        { title: __('Monthly Report'), href: reportIndex.url() },
        { title: __('Detail'), href: '' },
    ],
};

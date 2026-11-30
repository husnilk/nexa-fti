import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    ChevronRight,
    FileText,
    Plane,
    Timer,
    UserCheck,
    UserX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useDebounce } from '@/hooks/use-debounce';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { index as attendanceIndex } from '@/routes/employee-attendances';
import {
    index as reportIndex,
    show as reportShow,
} from '@/routes/employee-attendances/reports';
import { todayString } from '../components/attendance-utils';
import { MonthInput, monthLabel } from '../components/month-input';

type EmployeeReport = {
    id: string;
    name: string;
    emp_number: string;
    present_count: number;
    absent_count: number;
    leave_count: number;
    overtime_count: number;
    holiday_count: number;
};

type PageProps = {
    report: EmployeeReport[];
    filters: {
        search?: string | null;
        month?: string | null;
    };
};

const countColumns: { key: keyof EmployeeReport; label: string }[] = [
    { key: 'present_count', label: 'Presents' },
    { key: 'absent_count', label: 'Absents' },
    { key: 'leave_count', label: 'Leaves' },
    { key: 'overtime_count', label: 'Overtime' },
    { key: 'holiday_count', label: 'Holidays' },
];

export default function ReportsIndex({ report = [], filters }: PageProps) {
    const getInitials = useInitials();
    const [search, setSearch] = useState(filters.search || '');
    const [month, setMonth] = useState(
        filters.month || todayString().slice(0, 7),
    );
    const debouncedSearch = useDebounce(search, 400);
    const isFirstRender = useRef(true);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;

            return;
        }

        router.get(
            reportIndex.url(),
            { search: debouncedSearch || undefined, month },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }, [debouncedSearch, month]);

    const total = (key: keyof EmployeeReport): number =>
        report.reduce((sum, row) => sum + Number(row[key]), 0);

    return (
        <>
            <Head title={__('Attendance Monthly Report')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Attendance Monthly Report')}
                    description={__(
                        'Monthly summary of employee attendance stats (Presents, Absents, Leaves, Overtime, Holidays).',
                    )}
                >
                    <Link
                        href={attendanceIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Attendance')}
                    </Link>
                </PageHeader>

                <StatGroup columns={4}>
                    <Stat
                        label={__('Presents')}
                        icon={<UserCheck className="size-5" />}
                        value={total('present_count')}
                        hint={monthLabel(month)}
                    />
                    <Stat
                        label={__('Absents')}
                        icon={<UserX className="size-5" />}
                        value={total('absent_count')}
                    />
                    <Stat
                        label={__('Leaves')}
                        icon={<Plane className="size-5" />}
                        value={total('leave_count')}
                    />
                    <Stat
                        label={__('Overtime')}
                        icon={<Timer className="size-5" />}
                        value={total('overtime_count')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search employees...')}
                            />
                            <MonthInput value={month} onChange={setMonth} />
                        </>
                    }
                    footer={
                        report.length > 0 &&
                        __('Showing :count employees for :month', {
                            count: report.length,
                            month: monthLabel(month),
                        })
                    }
                >
                    <table className="w-full min-w-[820px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Employee')}</th>
                                {countColumns.map((column) => (
                                    <th
                                        key={column.key}
                                        className="w-28 px-6 py-3 text-right"
                                    >
                                        {__(column.label)}
                                    </th>
                                ))}
                                <th className="w-12 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {report.length === 0 ? (
                                <tr>
                                    <td colSpan={countColumns.length + 2}>
                                        <EmptyState
                                            icon={
                                                <FileText className="size-6" />
                                            }
                                            title={__(
                                                'No employee records found.',
                                            )}
                                        />
                                    </td>
                                </tr>
                            ) : (
                                report.map((row) => (
                                    <tr
                                        key={row.id}
                                        onClick={() =>
                                            router.visit(
                                                reportShow.url(
                                                    { employee: row.id },
                                                    { query: { month } },
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="size-9">
                                                    <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                        {getInitials(row.name)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {row.name}
                                                    </p>
                                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                                        {row.emp_number}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        {countColumns.map((column) => (
                                            <td
                                                key={column.key}
                                                className="px-6 py-4 text-right font-mono text-foreground tabular-nums"
                                            >
                                                {row[column.key]}
                                            </td>
                                        ))}
                                        <td className="px-6 py-4 text-right">
                                            <ChevronRight className="ml-auto size-4 text-muted-foreground/60 transition-colors group-hover:text-foreground" />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>
        </>
    );
}

ReportsIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Attendance'), href: attendanceIndex() },
        { title: __('Monthly Report'), href: reportIndex.url() },
    ],
};

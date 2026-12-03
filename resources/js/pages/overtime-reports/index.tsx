import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Briefcase,
    CalendarOff,
    Download,
    FileText,
    Timer,
    Users,
} from 'lucide-react';
import {
    EmptyState,
    PageHeader,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
} from '@/components/management-ui';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useInitials } from '@/hooks/use-initials';
import { __, intlLocale } from '@/lib/i18n';
import {
    exportMethod as overtimeReportsExport,
    index as overtimeReportsIndex,
} from '@/routes/overtime-reports';
import { index as overtimeRequestsIndex } from '@/routes/overtime-requests';

type EmployeeOvertime = {
    id: string;
    name: string;
    emp_number: string;
    request_count: number;
    workday_days: number;
    workday_hours: number;
    day_off_days: number;
    day_off_hours: number;
};

type PageProps = {
    report: EmployeeOvertime[];
    years: number[];
    filters: { year: number; month: number };
};

/** Hours with at most two decimals, in the reader's locale. */
function formatHours(hours: number): string {
    return new Intl.NumberFormat(intlLocale(), {
        maximumFractionDigits: 2,
    }).format(hours);
}

function monthName(month: number): string {
    return new Intl.DateTimeFormat(intlLocale(), { month: 'long' }).format(
        new Date(2000, month - 1),
    );
}

const months = Array.from({ length: 12 }, (_, i) => i + 1);

/**
 * The monthly overtime recap: hours each employee worked overtime in the
 * chosen month, on working days and on weekends or holidays.
 */
export default function OvertimeReportIndex({
    report = [],
    years,
    filters,
}: PageProps) {
    const getInitials = useInitials();
    const period = `${monthName(filters.month)} ${filters.year}`;

    function applyFilters(changes: Partial<PageProps['filters']>): void {
        router.get(
            overtimeReportsIndex.url(),
            { ...filters, ...changes },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }

    const sum = (
        key: Exclude<keyof EmployeeOvertime, 'id' | 'name' | 'emp_number'>,
    ): number => report.reduce((total, row) => total + row[key], 0);
    const totalWorkday = sum('workday_hours');
    const totalDayOff = sum('day_off_hours');

    return (
        <>
            <Head title={__('Overtime Report')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Overtime Report')}
                    description={__(
                        'Monthly recap of overtime hours per employee, on working days and on weekends or holidays.',
                    )}
                    icon={<Timer />}
                    actions={
                        <Button
                            variant="outline"
                            asChild
                            className="cursor-pointer gap-2"
                        >
                            <a
                                href={
                                    overtimeReportsExport({ query: filters })
                                        .url
                                }
                            >
                                <Download className="size-4" />
                                {__('Download Excel')}
                            </a>
                        </Button>
                    }
                >
                    <Link
                        href={overtimeRequestsIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Overtime Requests')}
                    </Link>
                </PageHeader>

                <StatGroup columns={4}>
                    <Stat
                        label={__('Employees')}
                        icon={<Users className="size-5" />}
                        value={report.length}
                        hint={period}
                    />
                    <Stat
                        label={__('Working Day Hours')}
                        icon={<Briefcase className="size-5" />}
                        value={formatHours(totalWorkday)}
                    />
                    <Stat
                        label={__('Weekend/Holiday Hours')}
                        icon={<CalendarOff className="size-5" />}
                        value={formatHours(totalDayOff)}
                    />
                    <Stat
                        label={__('Total Hours')}
                        icon={<Timer className="size-5" />}
                        value={formatHours(totalWorkday + totalDayOff)}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <div className="flex flex-wrap items-center gap-2">
                            <Select
                                value={String(filters.month)}
                                onValueChange={(value) =>
                                    applyFilters({ month: Number(value) })
                                }
                            >
                                <SelectTrigger
                                    className="w-40 bg-background"
                                    aria-label={__('Month')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {months.map((month) => (
                                        <SelectItem
                                            key={month}
                                            value={String(month)}
                                        >
                                            {monthName(month)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Select
                                value={String(filters.year)}
                                onValueChange={(value) =>
                                    applyFilters({ year: Number(value) })
                                }
                            >
                                <SelectTrigger
                                    className="w-28 bg-background"
                                    aria-label={__('Year')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {years.map((year) => (
                                        <SelectItem
                                            key={year}
                                            value={String(year)}
                                        >
                                            {year}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    }
                    footer={
                        report.length > 0 &&
                        __(
                            'Counts completed overtime only, by the actual hours members reported.',
                        )
                    }
                >
                    <table className="w-full min-w-[860px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th
                                    rowSpan={2}
                                    className="w-12 px-6 py-3 text-right align-bottom"
                                >
                                    {__('No.')}
                                </th>
                                <th
                                    rowSpan={2}
                                    className="px-6 py-3 align-bottom"
                                >
                                    {__('Employee')}
                                </th>
                                <th
                                    rowSpan={2}
                                    className="w-24 px-6 py-3 text-right align-bottom"
                                >
                                    {__('Requests')}
                                </th>
                                <th
                                    colSpan={2}
                                    className="border-l px-6 pt-3 pb-1 text-center"
                                >
                                    {__('Working Day')}
                                </th>
                                <th
                                    colSpan={2}
                                    className="border-l px-6 pt-3 pb-1 text-center"
                                >
                                    {__('Weekend/Holiday')}
                                </th>
                            </tr>
                            <tr className={tableHeadRowClass}>
                                <th className="w-24 border-l px-6 pt-1 pb-3 text-right">
                                    {__('Days')}
                                </th>
                                <th className="w-24 px-6 pt-1 pb-3 text-right">
                                    {__('Hours')}
                                </th>
                                <th className="w-24 border-l px-6 pt-1 pb-3 text-right">
                                    {__('Days')}
                                </th>
                                <th className="w-24 px-6 pt-1 pb-3 text-right">
                                    {__('Hours')}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {report.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <EmptyState
                                            icon={
                                                <FileText className="size-6" />
                                            }
                                            title={__(
                                                'No overtime in :period.',
                                                { period },
                                            )}
                                        />
                                    </td>
                                </tr>
                            ) : (
                                report.map((row, index) => (
                                    <tr key={row.id}>
                                        <td className="px-6 py-4 text-right text-muted-foreground tabular-nums">
                                            {index + 1}
                                        </td>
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
                                        <td className="px-6 py-4 text-right font-mono tabular-nums">
                                            {row.request_count}
                                        </td>
                                        <td className="border-l px-6 py-4 text-right font-mono tabular-nums">
                                            {row.workday_days}
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono tabular-nums">
                                            {formatHours(row.workday_hours)}
                                        </td>
                                        <td className="border-l px-6 py-4 text-right font-mono tabular-nums">
                                            {row.day_off_days}
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono tabular-nums">
                                            {formatHours(row.day_off_hours)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        {report.length > 0 && (
                            <tfoot>
                                <tr className="border-t bg-muted/40 text-sm font-semibold">
                                    <td className="px-6 py-3" colSpan={2}>
                                        {__('Total')}
                                    </td>
                                    <td className="px-6 py-3 text-right font-mono tabular-nums">
                                        {sum('request_count')}
                                    </td>
                                    <td className="border-l px-6 py-3 text-right font-mono tabular-nums">
                                        {sum('workday_days')}
                                    </td>
                                    <td className="px-6 py-3 text-right font-mono tabular-nums">
                                        {formatHours(totalWorkday)}
                                    </td>
                                    <td className="border-l px-6 py-3 text-right font-mono tabular-nums">
                                        {sum('day_off_days')}
                                    </td>
                                    <td className="px-6 py-3 text-right font-mono tabular-nums">
                                        {formatHours(totalDayOff)}
                                    </td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </TableCard>
            </div>
        </>
    );
}

OvertimeReportIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Overtime Requests'), href: overtimeRequestsIndex() },
        { title: __('Overtime Report'), href: overtimeReportsIndex.url() },
    ],
};

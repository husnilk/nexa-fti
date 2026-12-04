import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    CalendarOff,
    ClipboardCheck,
    Eye,
    FileText,
    MoreHorizontal,
    Pencil,
    Plane,
    Plus,
    Timer,
    Trash2,
    UserCheck,
    UserX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import EmployeeAttendanceController from '@/actions/App/Http/Controllers/Hr/EmployeeAttendanceController';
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
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/use-debounce';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as attendanceIndex,
    show as attendanceShow,
} from '@/routes/employee-attendances';
import { index as reportIndex } from '@/routes/employee-attendances/reports';
import { index as holidaysIndex } from '@/routes/holidays';
import type { Auth } from '@/types';
import type { AttendanceEmployeeOption, EmployeeAttendance } from '@/types/hr';
import { AttendanceFormModal } from './components/attendance-form-modal';
import { AttendanceStatusBadge } from './components/attendance-status-badge';
import {
    formatAttendanceDate,
    timeOf,
    todayString,
} from './components/attendance-utils';

type PageProps = {
    auth: Auth;
    attendances: EmployeeAttendance[];
    employees: AttendanceEmployeeOption[];
    filters: {
        search?: string | null;
        date?: string | null;
    };
};

export default function AttendanceIndex({
    attendances = [],
    employees = [],
    filters,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const getInitials = useInitials();
    const canManage = can(auth, 'hr.manage');

    const [search, setSearch] = useState(filters.search || '');
    const [date, setDate] = useState(filters.date || todayString());
    const debouncedSearch = useDebounce(search, 400);
    const isFirstRender = useRef(true);

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EmployeeAttendance | null>(null);
    const [deleting, setDeleting] = useState<EmployeeAttendance | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;

            return;
        }

        router.get(
            attendanceIndex.url(),
            { search: debouncedSearch || undefined, date },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }, [debouncedSearch, date]);

    const countOf = (status: EmployeeAttendance['status']): number =>
        attendances.filter((record) => record.status === status).length;

    function openForm(record: EmployeeAttendance | null): void {
        setEditing(record);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(EmployeeAttendanceController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeleting(null),
        });
    }

    return (
        <>
            <Head title={__('Employee Attendance')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<ClipboardCheck />}
                    title={__('Employee Attendance')}
                    description={__(
                        'Monitor and manage daily employee attendance records, statuses, work hours, and breaks.',
                    )}
                    actions={
                        <>
                            {can(auth, 'hr.view') && (
                                <Button
                                    variant="outline"
                                    asChild
                                    className="cursor-pointer gap-2"
                                >
                                    <Link href={holidaysIndex()}>
                                        <CalendarOff className="size-4" />
                                        {__('Holidays')}
                                    </Link>
                                </Button>
                            )}
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <Link
                                    href={reportIndex.url({
                                        query: { month: date.slice(0, 7) },
                                    })}
                                >
                                    <FileText className="size-4" />
                                    {__('Monthly Report')}
                                </Link>
                            </Button>
                            {canManage && (
                                <Button
                                    onClick={() => openForm(null)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Record')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Present')}
                        icon={<UserCheck className="size-5" />}
                        value={countOf('present')}
                        hint={__(':count records on this day', {
                            count: attendances.length,
                        })}
                    />
                    <Stat
                        label={__('Absent')}
                        icon={<UserX className="size-5" />}
                        value={countOf('absent')}
                    />
                    <Stat
                        label={__('On Leave')}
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
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search employees...')}
                            />
                            <div className="relative">
                                <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    type="date"
                                    value={date}
                                    onChange={(e) =>
                                        setDate(e.target.value || todayString())
                                    }
                                    aria-label={__('Date')}
                                    className="w-44 bg-background pl-9"
                                />
                            </div>
                        </>
                    }
                    footer={
                        attendances.length > 0 &&
                        __('Showing :count records for :date', {
                            count: attendances.length,
                            date: formatAttendanceDate(date, {
                                dateStyle: 'full',
                            }),
                        })
                    }
                >
                    <table className="w-full min-w-[820px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Employee')}</th>
                                <th className="px-6 py-3">{__('Date')}</th>
                                <th className="px-6 py-3">{__('Check In')}</th>
                                <th className="px-6 py-3">{__('Check Out')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {attendances.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={
                                                <ClipboardCheck className="size-6" />
                                            }
                                            title={
                                                search
                                                    ? __(
                                                          'No attendance records match your search',
                                                      )
                                                    : __(
                                                          'No attendance records found for this date.',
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
                                                        {__('Add Record')}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                attendances.map((record) => (
                                    <tr
                                        key={record.id}
                                        onClick={() =>
                                            router.visit(
                                                attendanceShow.url(record.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="size-9">
                                                    <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                        {getInitials(
                                                            record.employee
                                                                ?.name ?? '',
                                                        )}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {record.employee?.name}
                                                    </p>
                                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                                        {
                                                            record.employee
                                                                ?.emp_number
                                                        }
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatAttendanceDate(record.date)}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-foreground tabular-nums">
                                            {timeOf(record.check_in) || '—'}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-foreground tabular-nums">
                                            {timeOf(record.check_out) || '—'}
                                        </td>
                                        <td className="px-6 py-4">
                                            <AttendanceStatusBadge
                                                status={record.status}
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
                                                                    attendanceShow.url(
                                                                        record.id,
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
                                                                            record,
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
                                                                            record,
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

            <AttendanceFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                attendance={editing}
                employees={employees}
                defaultDate={date}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Attendance Record')}
                description={__(
                    'Are you sure you want to delete the attendance record for :name on :date?',
                    {
                        name: deleting?.employee?.name ?? '',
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

AttendanceIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Attendance'), href: attendanceIndex() },
    ],
};

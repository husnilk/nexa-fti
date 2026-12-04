import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    Clock,
    Coffee,
    Hash,
    NotebookText,
    Pencil,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import EmployeeAttendanceController from '@/actions/App/Http/Controllers/Hr/EmployeeAttendanceController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as attendanceIndex } from '@/routes/employee-attendances';
import { show as reportShow } from '@/routes/employee-attendances/reports';
import type { Auth } from '@/types';
import type { AttendanceEmployeeOption, EmployeeAttendance } from '@/types/hr';
import { AttendanceFormModal } from './components/attendance-form-modal';
import { AttendanceStatusBadge } from './components/attendance-status-badge';
import {
    dateOf,
    formatAttendanceDate,
    formatDuration,
    minutesBetween,
    timeOf,
} from './components/attendance-utils';

type PageProps = {
    auth: Auth;
    attendance: EmployeeAttendance;
    employees: AttendanceEmployeeOption[];
};

export default function AttendanceShow({
    attendance,
    employees = [],
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const getInitials = useInitials();
    const canManage = can(auth, 'hr.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const employee = attendance.employee;
    const breakMinutes = minutesBetween(
        attendance.break_in,
        attendance.break_out,
    );
    const shiftMinutes = minutesBetween(
        attendance.check_in,
        attendance.check_out,
    );
    const workedMinutes =
        shiftMinutes === null ? null : shiftMinutes - (breakMinutes ?? 0);

    function destroyAttendance(): void {
        router.delete(EmployeeAttendanceController.destroy.url(attendance.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
        });
    }

    return (
        <>
            <Head title={__('Attendance Details')} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={attendanceIndex({
                        query: { date: dateOf(attendance.date) },
                    })}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Attendance')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <Avatar className="size-16 text-lg">
                        <AvatarFallback className="bg-muted font-semibold text-muted-foreground">
                            {getInitials(employee?.name ?? '')}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {employee?.name}
                            </h1>
                            <AttendanceStatusBadge status={attendance.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <CalendarDays className="size-3.5" />
                                {formatAttendanceDate(attendance.date, {
                                    dateStyle: 'full',
                                })}
                            </span>
                            {employee && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Hash className="size-3.5" />
                                    <span className="font-mono">
                                        {employee.emp_number}
                                    </span>
                                </span>
                            )}
                            {employee && (
                                <Link
                                    href={reportShow.url(
                                        { employee: employee.id },
                                        {
                                            query: {
                                                month: dateOf(
                                                    attendance.date,
                                                ).slice(0, 7),
                                            },
                                        },
                                    )}
                                    className="hover:text-foreground hover:underline"
                                >
                                    {__('View monthly sheet')}
                                </Link>
                            )}
                        </div>
                    </div>
                    {canManage && (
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

                <div className="grid gap-6 lg:grid-cols-2">
                    <SectionCard
                        title={__('Work Hours')}
                        icon={<Clock className="size-4" />}
                        flush
                    >
                        <div className="grid grid-cols-3 gap-px bg-border">
                            <Metric
                                label={__('Check In')}
                                value={timeOf(attendance.check_in) || '—'}
                            />
                            <Metric
                                label={__('Check Out')}
                                value={timeOf(attendance.check_out) || '—'}
                            />
                            <Metric
                                label={__('Worked')}
                                value={formatDuration(workedMinutes)}
                            />
                        </div>
                    </SectionCard>

                    <SectionCard
                        title={__('Break Time')}
                        icon={<Coffee className="size-4" />}
                        flush
                    >
                        <div className="grid grid-cols-3 gap-px bg-border">
                            <Metric
                                label={__('Break Start')}
                                value={timeOf(attendance.break_in) || '—'}
                            />
                            <Metric
                                label={__('Break End')}
                                value={timeOf(attendance.break_out) || '—'}
                            />
                            <Metric
                                label={__('Duration')}
                                value={formatDuration(breakMinutes)}
                            />
                        </div>
                    </SectionCard>
                </div>

                <SectionCard
                    title={__('Notes')}
                    icon={<NotebookText className="size-4" />}
                >
                    <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                        {attendance.notes || (
                            <span className="text-muted-foreground">
                                {__('No notes available for this record.')}
                            </span>
                        )}
                    </p>
                </SectionCard>
            </div>

            <AttendanceFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                attendance={attendance}
                employees={employees}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Attendance Record')}
                description={__(
                    'Are you sure you want to delete the attendance record for :name on :date?',
                    {
                        name: employee?.name ?? '',
                        date: formatAttendanceDate(attendance.date),
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyAttendance}
            />
        </>
    );
}

AttendanceShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Attendance'), href: attendanceIndex() },
        { title: __('Detail'), href: '' },
    ],
};

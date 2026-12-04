import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    CalendarOff,
    Pencil,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import HolidayController from '@/actions/App/Http/Controllers/Hr/HolidayController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import {
    formatAttendanceDate,
    parseLocalDate,
} from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as attendanceIndex } from '@/routes/employee-attendances';
import { index as holidaysIndex } from '@/routes/holidays';
import type { Auth } from '@/types';
import type { Holiday } from '@/types/hr';
import { HolidayFormModal } from './components/holiday-form-modal';
import { HolidayTiming } from './components/holiday-timing';

type PageProps = {
    auth: Auth;
    holiday: Holiday;
};

export default function HolidayShow({ holiday }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = can(auth, 'hr.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const day = parseLocalDate(holiday.date).getDay();
    const isWeekend = day === 0 || day === 6;
    const year = parseLocalDate(holiday.date).getFullYear();

    function destroyHoliday(): void {
        router.delete(HolidayController.destroy.url(holiday.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
        });
    }

    return (
        <>
            <Head title={holiday.name} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={holidaysIndex({ query: { year } })}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Holidays')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <CalendarOff className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {holiday.name}
                            </h1>
                            <HolidayTiming date={holiday.date} />
                        </div>
                        <p className="text-sm text-muted-foreground">
                            {__('Public Holiday / Non-Working Day')}
                        </p>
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

                <SectionCard
                    title={__('Date')}
                    icon={<CalendarDays className="size-4" />}
                    flush
                >
                    <div className="grid gap-px bg-border sm:grid-cols-3">
                        <Metric
                            label={__('Date')}
                            value={formatAttendanceDate(holiday.date, {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric',
                            })}
                        />
                        <Metric
                            label={__('Day')}
                            value={formatAttendanceDate(holiday.date, {
                                weekday: 'long',
                            })}
                        />
                        <Metric
                            label={__('Falls On')}
                            value={isWeekend ? __('Weekend') : __('Weekday')}
                        />
                    </div>
                </SectionCard>
            </div>

            <HolidayFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                holiday={holiday}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Holiday')}
                description={__(
                    'Delete the holiday ":name" on :date? This cannot be undone.',
                    {
                        name: holiday.name,
                        date: formatAttendanceDate(holiday.date),
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyHoliday}
            />
        </>
    );
}

HolidayShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Attendance'), href: attendanceIndex() },
        { title: __('Holidays'), href: holidaysIndex() },
        { title: __('Detail'), href: '' },
    ],
};

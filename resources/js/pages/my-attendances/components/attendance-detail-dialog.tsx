import { CalendarOff, Clock, Coffee, NotebookText } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { __ } from '@/lib/i18n';
import { AttendanceStatusBadge } from '@/pages/employee-attendances/components/attendance-status-badge';
import {
    formatAttendanceDate,
    formatDuration,
    minutesBetween,
    timeOf,
} from '@/pages/employee-attendances/components/attendance-utils';
import type { EmployeeAttendance } from '@/types/hr';

/** Minutes worked: check in to check out, less the break. */
export function workedMinutes(attendance: EmployeeAttendance): number | null {
    const shift = minutesBetween(attendance.check_in, attendance.check_out);

    if (shift === null) {
        return null;
    }

    return (
        shift - (minutesBetween(attendance.break_in, attendance.break_out) ?? 0)
    );
}

function Section({
    title,
    icon,
    children,
}: {
    title: string;
    icon: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="overflow-hidden rounded-lg border">
            <h3 className="flex items-center gap-2 border-b bg-muted/30 px-4 py-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {icon}
                {title}
            </h3>
            {children}
        </section>
    );
}

function Figure({ label, value }: { label: string; value: string }) {
    return (
        <div className="bg-card px-4 py-3">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </p>
            <p className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
                {value}
            </p>
        </div>
    );
}

/** One day's attendance of the signed-in employee, read-only. */
export function AttendanceDetailDialog({
    attendance,
    holiday,
    onOpenChange,
}: {
    /** The record to show; the dialog is closed while it is null. */
    attendance: EmployeeAttendance | null;
    /** The holiday falling on the record's date, if any. */
    holiday?: string | null;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <Dialog open={attendance !== null} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                {attendance && (
                    <>
                        <DialogHeader>
                            <div className="flex flex-wrap items-center gap-2 pr-6">
                                <DialogTitle>
                                    {formatAttendanceDate(attendance.date, {
                                        dateStyle: 'full',
                                    })}
                                </DialogTitle>
                                <AttendanceStatusBadge
                                    status={attendance.status}
                                />
                            </div>
                            <DialogDescription>
                                {__('Your attendance record for this day.')}
                            </DialogDescription>
                        </DialogHeader>

                        {holiday && (
                            <p className="flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                                <CalendarOff className="size-4 shrink-0" />
                                {holiday}
                            </p>
                        )}

                        <div className="space-y-4">
                            <Section
                                title={__('Work Hours')}
                                icon={<Clock className="size-3.5" />}
                            >
                                <div className="grid grid-cols-3 gap-px bg-border">
                                    <Figure
                                        label={__('Check In')}
                                        value={
                                            timeOf(attendance.check_in) || '—'
                                        }
                                    />
                                    <Figure
                                        label={__('Check Out')}
                                        value={
                                            timeOf(attendance.check_out) || '—'
                                        }
                                    />
                                    <Figure
                                        label={__('Worked')}
                                        value={formatDuration(
                                            workedMinutes(attendance),
                                        )}
                                    />
                                </div>
                            </Section>

                            <Section
                                title={__('Break Time')}
                                icon={<Coffee className="size-3.5" />}
                            >
                                <div className="grid grid-cols-3 gap-px bg-border">
                                    <Figure
                                        label={__('Break Start')}
                                        value={
                                            timeOf(attendance.break_in) || '—'
                                        }
                                    />
                                    <Figure
                                        label={__('Break End')}
                                        value={
                                            timeOf(attendance.break_out) || '—'
                                        }
                                    />
                                    <Figure
                                        label={__('Duration')}
                                        value={formatDuration(
                                            minutesBetween(
                                                attendance.break_in,
                                                attendance.break_out,
                                            ),
                                        )}
                                    />
                                </div>
                            </Section>

                            <Section
                                title={__('Notes')}
                                icon={<NotebookText className="size-3.5" />}
                            >
                                <p className="px-4 py-3 text-sm leading-relaxed whitespace-pre-line text-foreground">
                                    {attendance.notes || (
                                        <span className="text-muted-foreground">
                                            {__(
                                                'No notes available for this record.',
                                            )}
                                        </span>
                                    )}
                                </p>
                            </Section>
                        </div>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

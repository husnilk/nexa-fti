import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import EmployeeAttendanceController from '@/actions/App/Http/Controllers/Hr/EmployeeAttendanceController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import type {
    AttendanceEmployeeOption,
    AttendanceStatus,
    EmployeeAttendance,
} from '@/types/hr';
import {
    attendanceStatusLabels,
    attendanceStatuses,
    dateOf,
    recordsWorkHours,
    timeOf,
    todayString,
} from './attendance-utils';

type TimeField = 'check_in' | 'check_out' | 'break_in' | 'break_out';

type AttendanceForm = {
    employee_id: string;
    date: string;
    status: AttendanceStatus;
    notes: string;
} & Record<TimeField, string>;

/**
 * Add or edit an attendance record. Times are entered as `HH:MM` and sent as
 * datetimes on the record's date; times that do not apply to the status are
 * cleared. Mount with a fresh `key` per open.
 */
export function AttendanceFormModal({
    open,
    onOpenChange,
    attendance,
    employees,
    defaultDate,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    attendance: EmployeeAttendance | null;
    employees: AttendanceEmployeeOption[];
    /** The date a new record starts on, e.g. the date the list is showing. */
    defaultDate?: string;
}) {
    const isEdit = attendance !== null;
    const { data, setData, transform, post, put, processing, errors } =
        useForm<AttendanceForm>({
            employee_id: attendance?.employee_id ?? '',
            date: attendance
                ? dateOf(attendance.date)
                : (defaultDate ?? todayString()),
            status: attendance?.status ?? 'present',
            check_in: timeOf(attendance?.check_in ?? null),
            check_out: timeOf(attendance?.check_out ?? null),
            break_in: timeOf(attendance?.break_in ?? null),
            break_out: timeOf(attendance?.break_out ?? null),
            notes: attendance?.notes ?? '',
        });

    const hasWorkHours = recordsWorkHours(data.status);
    const hasBreak = data.status === 'present';

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        transform((form) => {
            const toDateTime = (
                time: string,
                applies: boolean,
            ): string | null =>
                applies && time ? `${form.date} ${time}:00` : null;

            return {
                ...form,
                check_in: toDateTime(form.check_in, hasWorkHours),
                check_out: toDateTime(form.check_out, hasWorkHours),
                break_in: toDateTime(form.break_in, hasBreak),
                break_out: toDateTime(form.break_out, hasBreak),
            };
        });

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (attendance) {
            put(
                EmployeeAttendanceController.update.url(attendance.id),
                options,
            );
        } else {
            post(EmployeeAttendanceController.store.url(), options);
        }
    }

    function timeInput(field: TimeField, label: string, enabled: boolean) {
        return (
            <div className="grid gap-2">
                <Label htmlFor={`attendance-${field}`}>{label}</Label>
                <Input
                    id={`attendance-${field}`}
                    type="time"
                    value={enabled ? data[field] : ''}
                    onChange={(e) => setData(field, e.target.value)}
                    disabled={!enabled}
                />
                <InputError message={errors[field]} />
            </div>
        );
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Attendance Record')
                                : __('Add Attendance Record')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Manually log daily attendance for an employee.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="attendance-employee">
                            {__('Employee')}
                        </Label>
                        <EmployeeCombobox
                            id="attendance-employee"
                            employees={employees}
                            value={data.employee_id}
                            onChange={(employeeId) =>
                                setData('employee_id', employeeId)
                            }
                            placeholder={__('Select Employee')}
                        />
                        <InputError message={errors.employee_id} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="attendance-date">
                                {__('Date')}
                            </Label>
                            <Input
                                id="attendance-date"
                                type="date"
                                value={data.date}
                                onChange={(e) =>
                                    setData('date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="attendance-status">
                                {__('Status')}
                            </Label>
                            <Select
                                value={data.status}
                                onValueChange={(value) =>
                                    setData('status', value as AttendanceStatus)
                                }
                            >
                                <SelectTrigger id="attendance-status">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {attendanceStatuses.map((status) => (
                                        <SelectItem key={status} value={status}>
                                            {__(attendanceStatusLabels[status])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.status} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        {timeInput(
                            'check_in',
                            __('Check In Time'),
                            hasWorkHours,
                        )}
                        {timeInput(
                            'check_out',
                            __('Check Out Time'),
                            hasWorkHours,
                        )}
                        {timeInput('break_in', __('Break Start'), hasBreak)}
                        {timeInput('break_out', __('Break End'), hasBreak)}
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="attendance-notes">
                            {__('Notes')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="attendance-notes"
                            rows={3}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder={__(
                                'Reason for absence, leave details, etc.',
                            )}
                        />
                        <InputError message={errors.notes} />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            disabled={processing || data.employee_id === ''}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Record')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

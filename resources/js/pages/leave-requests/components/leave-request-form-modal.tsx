import { useForm } from '@inertiajs/react';
import { Send } from 'lucide-react';
import type { FormEvent } from 'react';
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
import { parseLocalDate } from '@/pages/employee-attendances/components/attendance-utils';

export type EmployeeOption = { id: string; name: string; emp_number: string };

/** Calendar days from start to end, both included; 0 when the range is not valid. */
function inclusiveDays(start: string, end: string): number {
    if (!start || !end) {
        return 0;
    }

    const days =
        Math.round(
            (parseLocalDate(end).getTime() - parseLocalDate(start).getTime()) /
                86_400_000,
        ) + 1;

    return days > 0 ? days : 0;
}

/**
 * Submit a leave request with its two approvers, either on an employee's behalf
 * (pass `employees` to show the employee picker) or as the signed-in employee.
 * Total days follows the dates (both included) and can be adjusted, e.g. to
 * leave out weekends. Mount with a fresh `key` per open.
 */
export function LeaveRequestFormModal({
    open,
    onOpenChange,
    url,
    employees,
    approvers,
    leaveTypes,
    description,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Where the request is posted. */
    url: string;
    /** Employees the request can be made for; leave out to submit as yourself. */
    employees?: EmployeeOption[];
    approvers: EmployeeOption[];
    leaveTypes: { id: number; name: string }[];
    description: string;
}) {
    const forEmployee = employees !== undefined;
    const { data, setData, post, processing, errors } = useForm({
        employee_id: '',
        leave_type_id: '',
        start_date: '',
        end_date: '',
        total_days: '1',
        reason: '',
        address_leave: '',
        contact_leave: '',
        approver_level_1_id: '',
        approver_level_2_id: '',
    });

    function setDate(field: 'start_date' | 'end_date', value: string): void {
        const next = { ...data, [field]: value };
        const days = inclusiveDays(next.start_date, next.end_date);

        setData({
            ...next,
            total_days: days > 0 ? String(days) : data.total_days,
        });
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(url, {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    const isComplete =
        (!forEmployee || data.employee_id !== '') &&
        data.leave_type_id !== '' &&
        data.start_date !== '' &&
        data.end_date !== '' &&
        data.reason.trim() !== '' &&
        data.approver_level_1_id !== '' &&
        data.approver_level_2_id !== '';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>{__('New Leave Request')}</DialogTitle>
                        <DialogDescription>{description}</DialogDescription>
                    </DialogHeader>

                    <div
                        className={
                            forEmployee ? 'grid gap-6 sm:grid-cols-2' : 'grid'
                        }
                    >
                        {forEmployee && (
                            <div className="grid gap-2">
                                <Label htmlFor="leave-employee">
                                    {__('Employee')}
                                </Label>
                                <EmployeeCombobox
                                    id="leave-employee"
                                    employees={employees}
                                    value={data.employee_id}
                                    onChange={(id) =>
                                        setData('employee_id', id)
                                    }
                                    placeholder={__('Select employee')}
                                />
                                <InputError message={errors.employee_id} />
                            </div>
                        )}
                        <div className="grid gap-2">
                            <Label htmlFor="leave-type">
                                {__('Leave Type')}
                            </Label>
                            <Select
                                value={data.leave_type_id}
                                onValueChange={(value) =>
                                    setData('leave_type_id', value)
                                }
                            >
                                <SelectTrigger id="leave-type">
                                    <SelectValue
                                        placeholder={__('Select leave type')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {leaveTypes.map((type) => (
                                        <SelectItem
                                            key={type.id}
                                            value={String(type.id)}
                                        >
                                            {type.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.leave_type_id} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="leave-start">
                                {__('Start Date')}
                            </Label>
                            <Input
                                id="leave-start"
                                type="date"
                                value={data.start_date}
                                onChange={(e) =>
                                    setDate('start_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.start_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="leave-end">{__('End Date')}</Label>
                            <Input
                                id="leave-end"
                                type="date"
                                value={data.end_date}
                                min={data.start_date || undefined}
                                onChange={(e) =>
                                    setDate('end_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.end_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="leave-days">
                                {__('Total Days')}
                            </Label>
                            <Input
                                id="leave-days"
                                type="number"
                                min={1}
                                inputMode="numeric"
                                value={data.total_days}
                                onChange={(e) =>
                                    setData('total_days', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.total_days} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="leave-reason">{__('Reason')}</Label>
                        <Textarea
                            id="leave-reason"
                            rows={3}
                            value={data.reason}
                            onChange={(e) => setData('reason', e.target.value)}
                            required
                        />
                        <InputError message={errors.reason} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="leave-approver-1">
                                {__('Level 1 Approver')}
                            </Label>
                            <EmployeeCombobox
                                id="leave-approver-1"
                                employees={approvers}
                                value={data.approver_level_1_id}
                                onChange={(id) =>
                                    setData('approver_level_1_id', id)
                                }
                                placeholder={__('Select level 1 approver')}
                            />
                            <InputError message={errors.approver_level_1_id} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="leave-approver-2">
                                {__('Level 2 Approver')}
                            </Label>
                            <EmployeeCombobox
                                id="leave-approver-2"
                                employees={approvers}
                                value={data.approver_level_2_id}
                                onChange={(id) =>
                                    setData('approver_level_2_id', id)
                                }
                                placeholder={__('Select level 2 approver')}
                            />
                            <InputError message={errors.approver_level_2_id} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="leave-address">
                                {__('Leave Address')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="leave-address"
                                value={data.address_leave}
                                onChange={(e) =>
                                    setData('address_leave', e.target.value)
                                }
                            />
                            <InputError message={errors.address_leave} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="leave-contact">
                                {__('Contact Number')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="leave-contact"
                                type="tel"
                                value={data.contact_leave}
                                onChange={(e) =>
                                    setData('contact_leave', e.target.value)
                                }
                            />
                            <InputError message={errors.contact_leave} />
                        </div>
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
                            disabled={processing || !isComplete}
                            className="cursor-pointer gap-2"
                        >
                            <Send className="size-4" />
                            {__('Submit Request')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

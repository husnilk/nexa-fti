import { useForm } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    CalendarClock,
    CalendarCog,
    Check,
    CircleCheck,
    CircleX,
} from 'lucide-react';
import type { FormEvent } from 'react';
import LeaveApprovalController from '@/actions/App/Http/Controllers/LeaveApprovalController';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import {
    dateOf,
    formatAttendanceDate,
} from '@/pages/employee-attendances/components/attendance-utils';
import type { LeaveRequest } from '@/types';

export type LeaveDecision = 'approve' | 'modify' | 'postpone' | 'reject';

const decisions: {
    value: LeaveDecision;
    label: string;
    hint: string;
    icon: LucideIcon;
    /** Classes for the selected card, its icon tile and its label. */
    tone: { card: string; icon: string; label: string };
}[] = [
    {
        value: 'approve',
        label: 'Approve',
        hint: 'Grant the leave as requested.',
        icon: CircleCheck,
        tone: {
            card: 'border-emerald-500 bg-emerald-50 ring-emerald-500/30 dark:bg-emerald-950/40',
            icon: 'bg-emerald-600 text-white',
            label: 'text-emerald-700 dark:text-emerald-400',
        },
    },
    {
        value: 'modify',
        label: 'Modify',
        hint: 'Grant the leave on other dates.',
        icon: CalendarCog,
        tone: {
            card: 'border-sky-500 bg-sky-50 ring-sky-500/30 dark:bg-sky-950/40',
            icon: 'bg-sky-600 text-white',
            label: 'text-sky-700 dark:text-sky-400',
        },
    },
    {
        value: 'postpone',
        label: 'Postpone',
        hint: 'Defer the leave to a later time.',
        icon: CalendarClock,
        tone: {
            card: 'border-orange-500 bg-orange-50 ring-orange-500/30 dark:bg-orange-950/40',
            icon: 'bg-orange-600 text-white',
            label: 'text-orange-700 dark:text-orange-400',
        },
    },
    {
        value: 'reject',
        label: 'Reject',
        hint: 'Refuse the leave.',
        icon: CircleX,
        tone: {
            card: 'border-destructive bg-destructive/5 ring-destructive/30',
            icon: 'bg-destructive text-white',
            label: 'text-destructive',
        },
    },
];

const urls: Record<LeaveDecision, (id: string) => string> = {
    approve: (id) => LeaveApprovalController.approve.url(id),
    modify: (id) => LeaveApprovalController.modify.url(id),
    postpone: (id) => LeaveApprovalController.postpone.url(id),
    reject: (id) => LeaveApprovalController.reject.url(id),
};

/**
 * Decide on a leave request: approve it, approve it on other dates, postpone
 * it or reject it. Every decision but a plain approval needs a reason, and a
 * modification needs the new dates. Mount with a fresh `key` per open.
 */
export function LeaveDecisionDialog({
    leaveRequest,
    decision,
    onOpenChange,
    description,
}: {
    /** The request being decided on; null keeps the dialog closed. */
    leaveRequest: LeaveRequest | null;
    /** The decision selected when the dialog opens. */
    decision: LeaveDecision;
    onOpenChange: (open: boolean) => void;
    description: string;
}) {
    const { data, setData, post, processing, errors, clearErrors } = useForm({
        decision,
        notes: '',
        start_date: leaveRequest ? dateOf(leaveRequest.start_date) : '',
        end_date: leaveRequest ? dateOf(leaveRequest.end_date) : '',
    });

    const isModify = data.decision === 'modify';
    const needsNotes = data.decision !== 'approve';
    const datesChanged =
        leaveRequest !== null &&
        (data.start_date !== dateOf(leaveRequest.start_date) ||
            data.end_date !== dateOf(leaveRequest.end_date));
    const canSubmit =
        !processing &&
        (!needsNotes || data.notes.trim() !== '') &&
        (!isModify ||
            (data.start_date !== '' &&
                data.end_date !== '' &&
                data.end_date >= data.start_date &&
                datesChanged));

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        if (!leaveRequest) {
            return;
        }

        post(urls[data.decision](leaveRequest.id), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    const selected = decisions.find((item) => item.value === data.decision)!;

    return (
        <Dialog open={leaveRequest !== null} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {__('Decide on Leave Request')}
                        </DialogTitle>
                        <DialogDescription>{description}</DialogDescription>
                    </DialogHeader>

                    <div
                        role="radiogroup"
                        aria-label={__('Decision')}
                        className="grid grid-cols-2 gap-2"
                    >
                        {decisions.map((item) => {
                            const isSelected = data.decision === item.value;

                            return (
                                <button
                                    key={item.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={isSelected}
                                    onClick={() => {
                                        clearErrors();
                                        setData('decision', item.value);
                                    }}
                                    className={cn(
                                        'relative flex cursor-pointer items-start gap-3 rounded-lg border-2 p-3 text-left transition-all',
                                        isSelected
                                            ? cn(
                                                  'shadow-sm ring-4',
                                                  item.tone.card,
                                              )
                                            : 'border-border opacity-70 hover:border-muted-foreground/40 hover:bg-muted/50 hover:opacity-100',
                                    )}
                                >
                                    <span
                                        className={cn(
                                            'flex size-8 shrink-0 items-center justify-center rounded-md transition-colors',
                                            isSelected
                                                ? item.tone.icon
                                                : 'bg-muted text-muted-foreground',
                                        )}
                                    >
                                        <item.icon className="size-4" />
                                    </span>
                                    <span className="min-w-0 pr-4">
                                        <span
                                            className={cn(
                                                'block text-sm font-medium',
                                                isSelected &&
                                                    cn(
                                                        'font-semibold',
                                                        item.tone.label,
                                                    ),
                                            )}
                                        >
                                            {__(item.label)}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">
                                            {__(item.hint)}
                                        </span>
                                    </span>
                                    {isSelected && (
                                        <span
                                            className={cn(
                                                'absolute top-2 right-2 flex size-4 items-center justify-center rounded-full',
                                                item.tone.icon,
                                            )}
                                        >
                                            <Check className="size-3" />
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {isModify && leaveRequest && (
                        <div className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/50 p-4 dark:border-sky-900 dark:bg-sky-950/20">
                            <p className="text-xs text-muted-foreground">
                                {__('Requested: :start – :end', {
                                    start: formatAttendanceDate(
                                        leaveRequest.start_date,
                                    ),
                                    end: formatAttendanceDate(
                                        leaveRequest.end_date,
                                    ),
                                })}
                            </p>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="decision-start">
                                        {__('New Start Date')}
                                    </Label>
                                    <Input
                                        id="decision-start"
                                        type="date"
                                        value={data.start_date}
                                        onChange={(e) =>
                                            setData(
                                                'start_date',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError message={errors.start_date} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="decision-end">
                                        {__('New End Date')}
                                    </Label>
                                    <Input
                                        id="decision-end"
                                        type="date"
                                        value={data.end_date}
                                        min={data.start_date || undefined}
                                        onChange={(e) =>
                                            setData('end_date', e.target.value)
                                        }
                                        required
                                    />
                                    <InputError message={errors.end_date} />
                                </div>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'The days are counted again from the new dates. The requested dates are kept on the request.',
                                )}
                            </p>
                        </div>
                    )}

                    <div className="grid gap-2">
                        <Label htmlFor="decision-notes">
                            {needsNotes ? __('Reason') : __('Notes')}{' '}
                            {!needsNotes && (
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            )}
                        </Label>
                        <Textarea
                            id="decision-notes"
                            rows={3}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder={
                                needsNotes
                                    ? __('Explain the reason for this decision')
                                    : __('Add notes for this action...')
                            }
                            required={needsNotes}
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
                            variant={
                                data.decision === 'reject'
                                    ? 'destructive'
                                    : 'default'
                            }
                            disabled={!canSubmit}
                            className="cursor-pointer gap-2"
                        >
                            <selected.icon className="size-4" />
                            {__(selected.label)}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

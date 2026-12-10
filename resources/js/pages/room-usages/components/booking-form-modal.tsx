import { useForm } from '@inertiajs/react';
import {
    Building2,
    CalendarDays,
    Clock,
    DoorOpen,
    FileText,
    Info,
    Send,
    UserRound,
    Users,
} from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import RoomUsageController from '@/actions/App/Http/Controllers/RoomUsageController';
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
import { cn } from '@/lib/utils';
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import type { BookableRoom } from '@/types';
import type { AccountEmployee } from '@/types/account';
import { clockMinutes, formatBookingDay, formatMinutes } from './booking-utils';

const PURPOSE_LIMIT = 255;

/** Lengths offered as one-click end times, in minutes. */
const DURATION_PRESETS = [60, 90, 120, 180];

function pad(value: number): string {
    return String(value).padStart(2, '0');
}

/** Today as "YYYY-MM-DD" in the browser's time zone. */
function todayString(): string {
    const now = new Date();

    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "HH:MM" for minutes since midnight. */
function clockFromMinutes(minutes: number): string {
    return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** One numbered part of the form, with its title and a short hint. */
function FormSection({
    step,
    icon,
    title,
    hint,
    children,
}: {
    step: number;
    icon: ReactNode;
    title: string;
    hint: string;
    children: ReactNode;
}) {
    return (
        <section className="grid gap-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
            <div className="flex gap-3 sm:block sm:space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        {step}
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="text-muted-foreground [&_svg]:size-3.5">
                            {icon}
                        </span>
                        {title}
                    </span>
                </div>
                <p className="hidden text-xs leading-relaxed text-muted-foreground sm:block">
                    {hint}
                </p>
            </div>
            <div className="grid gap-4">{children}</div>
        </section>
    );
}

/**
 * Request a booking for one of the public rooms on one date, from a start
 * time to an end time. It waits for approval and is refused if an approved
 * booking already holds the room. Mount with a fresh `key` per open.
 */
export function BookingFormModal({
    open,
    onOpenChange,
    rooms,
    requesters,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    rooms: BookableRoom[];
    /** Employees a room manager may book for; null for everyone else. */
    requesters: AccountEmployee[] | null;
}) {
    const { data, setData, post, processing, errors } = useForm({
        room_id: '',
        user_id: '',
        date: '',
        start_time: '',
        end_time: '',
        purpose: '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(RoomUsageController.store.url(), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    const today = todayString();
    /** The steps after the requester shift by one when it is shown. */
    const stepOffset = requesters ? 1 : 0;
    const selectedRoom = rooms.find((room) => room.id === data.room_id);
    const start = clockMinutes(data.start_time);
    const end = clockMinutes(data.end_time);
    const duration = start !== null && end !== null ? end - start : null;

    const now = new Date();
    const problems = {
        date:
            data.date !== '' && data.date < today
                ? __('Choose today or a later date.')
                : undefined,
        start_time:
            data.date === today &&
            start !== null &&
            start <= now.getHours() * 60 + now.getMinutes()
                ? __('The start time has already passed.')
                : undefined,
        end_time:
            duration !== null && duration <= 0
                ? __('The end time must be after the start time.')
                : undefined,
    };

    const isComplete =
        data.room_id !== '' &&
        data.date !== '' &&
        data.start_time !== '' &&
        data.end_time !== '' &&
        data.purpose.trim() !== '' &&
        Object.values(problems).every((problem) => problem === undefined);

    const hasSchedule = data.date !== '' && duration !== null && duration > 0;

    function applyDuration(minutes: number): void {
        if (start === null) {
            return;
        }

        setData('end_time', clockFromMinutes(Math.min(start + minutes, 1439)));
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader className="border-b pb-4">
                        <DialogTitle className="flex items-center gap-2">
                            <DoorOpen className="size-5 text-primary" />
                            {__('Propose Usage')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Request a public room. The booking is confirmed once it is approved.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    {requesters && (
                        <FormSection
                            step={1}
                            icon={<UserRound />}
                            title={__('Requester')}
                            hint={__(
                                'Book on behalf of another employee, or leave it as yourself.',
                            )}
                        >
                            <div className="grid gap-2">
                                <Label htmlFor="booking-requester">
                                    {__('Requester')}
                                </Label>
                                <EmployeeCombobox
                                    id="booking-requester"
                                    employees={requesters}
                                    value={data.user_id}
                                    onChange={(value) =>
                                        setData('user_id', value)
                                    }
                                    placeholder={__('Myself')}
                                    clearLabel={__('Myself')}
                                />
                                <InputError message={errors.user_id} />
                            </div>
                        </FormSection>
                    )}

                    <FormSection
                        step={1 + stepOffset}
                        icon={<DoorOpen />}
                        title={__('Room')}
                        hint={__('Only public rooms can be booked.')}
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="booking-room">{__('Room')}</Label>
                            <Select
                                value={data.room_id}
                                onValueChange={(value) =>
                                    setData('room_id', value)
                                }
                            >
                                <SelectTrigger
                                    id="booking-room"
                                    className="w-full"
                                    aria-invalid={!!errors.room_id}
                                >
                                    <SelectValue
                                        placeholder={__('Choose a room')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {rooms.map((room) => (
                                        <SelectItem
                                            key={room.id}
                                            value={room.id}
                                        >
                                            {room.name}
                                            <span className="ml-1 font-mono text-xs text-muted-foreground">
                                                {room.code}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.room_id} />
                        </div>

                        {selectedRoom && (
                            <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                                {selectedRoom.building?.name && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Building2 className="size-3.5" />
                                        {selectedRoom.building.name}
                                    </span>
                                )}
                                <span className="inline-flex items-center gap-1.5">
                                    <Users className="size-3.5" />
                                    {__(':count people', {
                                        count: selectedRoom.capacity,
                                    })}
                                </span>
                            </div>
                        )}
                    </FormSection>

                    <FormSection
                        step={2 + stepOffset}
                        icon={<CalendarDays />}
                        title={__('Schedule')}
                        hint={__(
                            'A booking covers one day. Book each day separately for longer events.',
                        )}
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="booking-date">{__('Date')}</Label>
                            <Input
                                id="booking-date"
                                type="date"
                                min={today}
                                value={data.date}
                                onChange={(e) =>
                                    setData('date', e.target.value)
                                }
                                aria-invalid={!!(errors.date ?? problems.date)}
                                required
                            />
                            <InputError
                                message={errors.date ?? problems.date}
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="booking-start">
                                    {__('Start Time')}
                                </Label>
                                <Input
                                    id="booking-start"
                                    type="time"
                                    step={300}
                                    value={data.start_time}
                                    onChange={(e) =>
                                        setData('start_time', e.target.value)
                                    }
                                    aria-invalid={
                                        !!(
                                            errors.start_time ??
                                            problems.start_time
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={
                                        errors.start_time ?? problems.start_time
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="booking-end">
                                    {__('End Time')}
                                </Label>
                                <Input
                                    id="booking-end"
                                    type="time"
                                    step={300}
                                    min={data.start_time || undefined}
                                    value={data.end_time}
                                    onChange={(e) =>
                                        setData('end_time', e.target.value)
                                    }
                                    aria-invalid={
                                        !!(errors.end_time ?? problems.end_time)
                                    }
                                    required
                                />
                                <InputError
                                    message={
                                        errors.end_time ?? problems.end_time
                                    }
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                                {__('Duration')}
                            </span>
                            {DURATION_PRESETS.map((minutes) => (
                                <Button
                                    key={minutes}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={start === null}
                                    onClick={() => applyDuration(minutes)}
                                    className={cn(
                                        'h-7 cursor-pointer rounded-full px-3 text-xs',
                                        duration === minutes &&
                                            'border-primary bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary',
                                    )}
                                >
                                    {formatMinutes(minutes)}
                                </Button>
                            ))}
                        </div>

                        <div
                            className={cn(
                                'flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-sm',
                                hasSchedule
                                    ? 'border-primary/20 bg-primary/5'
                                    : 'border-dashed text-muted-foreground',
                            )}
                        >
                            <Clock
                                className={cn(
                                    'mt-0.5 size-4 shrink-0',
                                    hasSchedule
                                        ? 'text-primary'
                                        : 'text-muted-foreground',
                                )}
                            />
                            {hasSchedule ? (
                                <p>
                                    <span className="font-medium text-foreground">
                                        {formatBookingDay(data.date)}
                                    </span>
                                    <span className="text-muted-foreground tabular-nums">
                                        {' · '}
                                        {data.start_time} – {data.end_time}
                                        {' · '}
                                        {formatMinutes(duration ?? 0)}
                                    </span>
                                </p>
                            ) : (
                                <p className="text-xs leading-5">
                                    {__(
                                        'Pick a date and the start and end times to see the booking summary.',
                                    )}
                                </p>
                            )}
                        </div>
                    </FormSection>

                    <FormSection
                        step={3 + stepOffset}
                        icon={<FileText />}
                        title={__('Purpose')}
                        hint={__(
                            'Tell the approver what the room is for so they can decide quickly.',
                        )}
                    >
                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="booking-purpose">
                                    {__('Purpose')}
                                </Label>
                                <span className="text-xs text-muted-foreground tabular-nums">
                                    {data.purpose.length}/{PURPOSE_LIMIT}
                                </span>
                            </div>
                            <Textarea
                                id="booking-purpose"
                                rows={3}
                                maxLength={PURPOSE_LIMIT}
                                value={data.purpose}
                                onChange={(e) =>
                                    setData('purpose', e.target.value)
                                }
                                placeholder={__(
                                    'e.g. Thesis defense for the IS study program',
                                )}
                                aria-invalid={!!errors.purpose}
                                required
                            />
                            <InputError message={errors.purpose} />
                        </div>
                    </FormSection>

                    <DialogFooter className="items-center border-t pt-4 sm:justify-between">
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Info className="size-3.5 shrink-0" />
                            {__(
                                'The request is refused if the room is already booked at that time.',
                            )}
                        </p>
                        <div className="flex gap-2">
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
                        </div>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

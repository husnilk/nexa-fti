import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Clock,
    ExternalLink,
    User,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { PageHeader, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { can } from '@/pages/employees/components/employee-utils';
import {
    index as roomUsagesIndex,
    report as roomUsagesReport,
    show as roomUsageShow,
} from '@/routes/room-usages';
import type { Auth, BookableRoom, RoomBooking } from '@/types';
import {
    BookingStatusBadge,
    formatBookingDay,
    formatBookingTime,
} from './components/booking-utils';

type PageProps = {
    auth: Auth;
    rooms: BookableRoom[];
    selectedRoomId: string | null;
    usages: RoomBooking[];
};

const monthFormatter = new Intl.DateTimeFormat(intlLocale(), {
    month: 'long',
    year: 'numeric',
});
const weekdayFormatter = new Intl.DateTimeFormat(intlLocale(), {
    weekday: 'short',
});
const timeFormatter = new Intl.DateTimeFormat(intlLocale(), {
    hour: '2-digit',
    minute: '2-digit',
});

/** Sunday-first short weekday names in the current locale. */
const weekdays = Array.from({ length: 7 }, (_, index) =>
    weekdayFormatter.format(new Date(2024, 0, 7 + index)),
);

function startOfDay(date: Date): number {
    return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
    ).getTime();
}

/** Approved bookings of one public room, laid out on a monthly calendar. */
export default function RoomUsageReport({
    rooms,
    selectedRoomId,
    usages,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const [currentDate, setCurrentDate] = useState(() => new Date());
    const [selected, setSelected] = useState<RoomBooking | null>(null);

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const selectedRoom = rooms.find((room) => room.id === selectedRoomId);
    const today = startOfDay(new Date());

    const firstDayIndex = new Date(year, month, 1).getDay();
    const cells = Array.from({ length: 42 }, (_, index) => {
        const date = new Date(year, month, index - firstDayIndex + 1);

        return { date, isCurrentMonth: date.getMonth() === month };
    });

    function usagesOn(date: Date): RoomBooking[] {
        const day = startOfDay(date);

        return usages
            .filter(
                (usage) =>
                    day >= startOfDay(new Date(usage.start_time)) &&
                    day <= startOfDay(new Date(usage.end_time)),
            )
            .sort((a, b) => a.start_time.localeCompare(b.start_time));
    }

    const bookingsThisMonth = usages.filter((usage) => {
        const start = new Date(usage.start_time);

        return start.getFullYear() === year && start.getMonth() === month;
    }).length;

    return (
        <>
            <Head title={__('Room Usage Report')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Room Usage Report')}
                    description={__(
                        'Monthly calendar view of public room reservations',
                    )}
                    icon={<CalendarDays />}
                    actions={
                        <Select
                            value={selectedRoomId ?? undefined}
                            onValueChange={(roomId) =>
                                router.get(
                                    roomUsagesReport.url({
                                        query: { room_id: roomId },
                                    }),
                                    {},
                                    { preserveState: true },
                                )
                            }
                        >
                            <SelectTrigger
                                className="w-64 bg-background"
                                aria-label={__('Room')}
                            >
                                <SelectValue
                                    placeholder={__('Choose a room')}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                {rooms.map((room) => (
                                    <SelectItem key={room.id} value={room.id}>
                                        {room.name}
                                        <span className="ml-1 font-mono text-xs text-muted-foreground">
                                            {room.code}
                                        </span>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    }
                >
                    <Link
                        href={roomUsagesIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Room Usages')}
                    </Link>
                </PageHeader>

                {selectedRoom && (
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">
                            {selectedRoom.name}
                        </span>
                        {selectedRoom.building && (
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
                        <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="size-3.5" />
                            {__(':count bookings this month', {
                                count: bookingsThisMonth,
                            })}
                        </span>
                    </div>
                )}

                <SectionCard
                    title={monthFormatter.format(currentDate)}
                    icon={<CalendarDays className="size-4" />}
                    flush
                    action={
                        <div className="flex items-center gap-1">
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() =>
                                    setCurrentDate(new Date(year, month - 1, 1))
                                }
                                aria-label={__('Previous month')}
                                className="size-8 cursor-pointer"
                            >
                                <ChevronLeft className="size-4" />
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setCurrentDate(new Date())}
                                className="cursor-pointer"
                            >
                                {__('Today')}
                            </Button>
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() =>
                                    setCurrentDate(new Date(year, month + 1, 1))
                                }
                                aria-label={__('Next month')}
                                className="size-8 cursor-pointer"
                            >
                                <ChevronRight className="size-4" />
                            </Button>
                        </div>
                    }
                >
                    {rooms.length === 0 ? (
                        <p className="px-6 py-12 text-center text-sm text-muted-foreground">
                            {__('There are no public rooms to report on yet.')}
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <div className="grid min-w-[720px] grid-cols-7 border-b bg-muted/40 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                {weekdays.map((day) => (
                                    <div key={day} className="px-3 py-2">
                                        {day}
                                    </div>
                                ))}
                            </div>
                            <div className="grid min-w-[720px] grid-cols-7">
                                {cells.map(({ date, isCurrentMonth }) => {
                                    const dayUsages = usagesOn(date);
                                    const isToday = startOfDay(date) === today;

                                    return (
                                        <div
                                            key={date.toISOString()}
                                            className={cn(
                                                'min-h-28 space-y-1 border-r border-b p-2 [&:nth-child(7n)]:border-r-0',
                                                !isCurrentMonth &&
                                                    'bg-muted/30 text-muted-foreground',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'inline-flex size-6 items-center justify-center rounded-full text-xs tabular-nums',
                                                    isToday &&
                                                        'bg-primary font-semibold text-primary-foreground',
                                                )}
                                            >
                                                {date.getDate()}
                                            </span>
                                            {dayUsages.map((usage) => (
                                                <button
                                                    key={usage.id}
                                                    type="button"
                                                    onClick={() =>
                                                        setSelected(usage)
                                                    }
                                                    className="block w-full cursor-pointer truncate rounded-sm bg-primary/10 px-1.5 py-0.5 text-left text-xs text-primary transition-colors hover:bg-primary/20"
                                                    title={usage.purpose ?? ''}
                                                >
                                                    <span className="tabular-nums">
                                                        {timeFormatter.format(
                                                            new Date(
                                                                usage.start_time,
                                                            ),
                                                        )}
                                                    </span>{' '}
                                                    {usage.purpose}
                                                </button>
                                            ))}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </SectionCard>
            </div>

            <Dialog
                open={selected !== null}
                onOpenChange={(open) => !open && setSelected(null)}
            >
                <DialogContent className="sm:max-w-md">
                    {selected && (
                        <>
                            <DialogHeader>
                                <DialogTitle>
                                    {__('Room Reservation Details')}
                                </DialogTitle>
                                <DialogDescription>
                                    {selectedRoom?.name}
                                </DialogDescription>
                            </DialogHeader>
                            <dl className="space-y-3 text-sm">
                                <div className="flex items-center gap-2">
                                    <CalendarDays className="size-4 text-muted-foreground" />
                                    {formatBookingDay(selected.start_time)}
                                </div>
                                <div className="flex items-center gap-2 tabular-nums">
                                    <Clock className="size-4 text-muted-foreground" />
                                    {formatBookingTime(
                                        selected.start_time,
                                        selected.end_time,
                                    )}
                                </div>
                                {selected.user && (
                                    <div className="flex items-center gap-2">
                                        <User className="size-4 text-muted-foreground" />
                                        {selected.user.name}
                                    </div>
                                )}
                                <div>
                                    <BookingStatusBadge
                                        status={selected.status}
                                    />
                                </div>
                                {selected.purpose && (
                                    <p className="rounded-md bg-muted/50 px-3 py-2 text-foreground">
                                        {selected.purpose}
                                    </p>
                                )}
                            </dl>
                            {(can(auth, 'room.view') ||
                                can(auth, 'room.manage') ||
                                String(selected.user_id) ===
                                    String(auth.user.id)) && (
                                <Button
                                    variant="outline"
                                    asChild
                                    className="cursor-pointer gap-2"
                                >
                                    <Link href={roomUsageShow(selected.id)}>
                                        <ExternalLink className="size-4" />
                                        {__('View Detail')}
                                    </Link>
                                </Button>
                            )}
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

RoomUsageReport.layout = {
    breadcrumbs: [
        { title: __('Room Usages'), href: roomUsagesIndex() },
        { title: __('Usage Report'), href: roomUsagesReport() },
    ],
};

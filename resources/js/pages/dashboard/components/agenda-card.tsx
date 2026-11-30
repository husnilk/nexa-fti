import type { LucideIcon } from 'lucide-react';
import {
    CalendarDays,
    DoorOpen,
    PartyPopper,
    Presentation,
    Users,
} from 'lucide-react';
import { SectionCard } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { show as eventShow } from '@/routes/events';
import { show as meetingShow } from '@/routes/meetings';
import type { DashboardAgenda, DashboardAgendaItem } from '@/types/dashboard';
import {
    daysUntil,
    formatDate,
    ListLink,
    SectionEmpty,
} from './dashboard-utils';

const itemTypes: Record<
    DashboardAgendaItem['type'],
    { label: string; icon: LucideIcon }
> = {
    meeting: { label: 'Meeting', icon: Users },
    event: { label: 'Event', icon: Presentation },
    holiday: { label: 'Holiday', icon: PartyPopper },
};

function dayLabel(date: string, today: string): string {
    const days = daysUntil(date, today);

    if (days === 0) {
        return __('Today');
    }

    if (days === 1) {
        return __('Tomorrow');
    }

    return formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' });
}

/**
 * Meetings, events and holidays in the coming days, grouped by day, and today's
 * approved room bookings.
 */
export function AgendaCard({
    agenda,
    today,
}: {
    agenda: DashboardAgenda;
    today: string;
}) {
    const days = agenda.items.reduce<Record<string, DashboardAgendaItem[]>>(
        (groups, item) => {
            (groups[item.date] ??= []).push(item);

            return groups;
        },
        {},
    );

    return (
        <SectionCard
            title={__('Agenda')}
            icon={<CalendarDays className="size-4" />}
            action={
                <span className="text-xs text-muted-foreground">
                    {__('Next :count days', { count: agenda.days })}
                </span>
            }
            flush
        >
            <div className="grid lg:grid-cols-[1fr_18rem] lg:divide-x">
                <div>
                    {agenda.items.length === 0 ? (
                        <SectionEmpty>
                            {__('Nothing scheduled in the coming days.')}
                        </SectionEmpty>
                    ) : (
                        <div className="divide-y">
                            {Object.entries(days).map(([date, items]) => (
                                <div key={date}>
                                    <p className="bg-muted/30 px-6 py-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        {dayLabel(date, today)}
                                    </p>
                                    <ul className="divide-y">
                                        {items.map((item) => (
                                            <li key={`${item.type}-${item.id}`}>
                                                <AgendaRow item={item} />
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {agenda.roomBookings !== null && (
                    <div className="border-t lg:border-t-0">
                        <p className="flex items-center gap-2 bg-muted/30 px-6 py-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            <DoorOpen className="size-3.5" />
                            {__('Room Bookings Today')}
                        </p>
                        {agenda.roomBookings.length === 0 ? (
                            <SectionEmpty>
                                {__('No rooms booked today.')}
                            </SectionEmpty>
                        ) : (
                            <ul className="divide-y">
                                {agenda.roomBookings.map((booking) => (
                                    <li key={booking.id} className="px-6 py-3">
                                        <p className="flex items-baseline justify-between gap-3 text-sm">
                                            <span className="truncate font-medium text-foreground">
                                                {booking.room ?? '—'}
                                            </span>
                                            <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                                                {booking.start}–{booking.end}
                                            </span>
                                        </p>
                                        {booking.purpose && (
                                            <p className="truncate text-xs text-muted-foreground">
                                                {booking.purpose}
                                            </p>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </div>
        </SectionCard>
    );
}

function AgendaRow({ item }: { item: DashboardAgendaItem }) {
    const type = itemTypes[item.type];
    const content = (
        <div className="flex items-center gap-3">
            <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                {item.time ?? __('All day')}
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <type.icon className="size-4" />
            </span>
            <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                    {item.title}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                    {__(type.label)}
                    {item.place && <> · {item.place}</>}
                </p>
            </div>
        </div>
    );

    if (item.type === 'meeting') {
        return (
            <ListLink href={meetingShow(String(item.id))}>{content}</ListLink>
        );
    }

    if (item.type === 'event') {
        return <ListLink href={eventShow(Number(item.id))}>{content}</ListLink>;
    }

    return <div className="px-6 py-3">{content}</div>;
}

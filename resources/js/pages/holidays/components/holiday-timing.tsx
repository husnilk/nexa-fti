import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import {
    parseLocalDate,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';

/** Whole days from today to the date; negative once it has passed. */
export function daysFromToday(date: string): number {
    return Math.round(
        (parseLocalDate(date).getTime() -
            parseLocalDate(todayString()).getTime()) /
            86_400_000,
    );
}

/** "Today", "Tomorrow", "In N days" or "Passed", relative to today. */
export function HolidayTiming({ date }: { date: string }) {
    const days = daysFromToday(date);

    if (days < 0) {
        return <span className="text-muted-foreground">{__('Passed')}</span>;
    }

    if (days === 0) {
        return (
            <Badge
                className="border-primary/20 bg-primary/10 text-primary"
                variant="outline"
            >
                {__('Today')}
            </Badge>
        );
    }

    return (
        <span className="text-foreground tabular-nums">
            {days === 1
                ? __('Tomorrow')
                : __('In :count days', { count: days })}
        </span>
    );
}

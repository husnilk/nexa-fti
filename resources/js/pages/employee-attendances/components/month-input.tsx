import { CalendarDays } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { __, intlLocale } from '@/lib/i18n';

/** e.g. "November 2026" for `2026-11`. */
export function monthLabel(month: string): string {
    const [year, monthNumber] = month.split('-').map(Number);

    return new Intl.DateTimeFormat(intlLocale(), {
        month: 'long',
        year: 'numeric',
    }).format(new Date(year, monthNumber - 1));
}

/** A month picker with a calendar icon, sized for a table toolbar. */
export function MonthInput({
    value,
    onChange,
}: {
    value: string;
    onChange: (month: string) => void;
}) {
    return (
        <div className="relative">
            <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
                type="month"
                value={value}
                onChange={(e) => e.target.value && onChange(e.target.value)}
                aria-label={__('Month')}
                className="w-48 bg-background pl-9"
            />
        </div>
    );
}

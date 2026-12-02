import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** A titled card of label/value pairs on a profile page. */
export function DetailCard({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <Card className="gap-0 py-0">
            <CardHeader className="border-b px-5 py-4">
                <CardTitle className="text-sm font-semibold">{title}</CardTitle>
            </CardHeader>
            <CardContent className="px-5 py-4">
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    {children}
                </dl>
            </CardContent>
        </Card>
    );
}

/** One label/value pair in a {@link DetailCard}; empty values show a dash. */
export function DetailItem({
    label,
    mono = false,
    className,
    children,
}: {
    label: string;
    mono?: boolean;
    className?: string;
    children?: ReactNode;
}) {
    const isEmpty =
        children === null ||
        children === undefined ||
        children === '' ||
        children === false;

    return (
        <div className={cn('min-w-0 space-y-1', className)}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd
                className={cn(
                    'text-sm break-words text-foreground',
                    mono && 'font-mono',
                    isEmpty && 'text-muted-foreground',
                )}
            >
                {isEmpty ? '—' : children}
            </dd>
        </div>
    );
}

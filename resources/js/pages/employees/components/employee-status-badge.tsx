import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export function EmployeeStatusBadge({ isActive }: { isActive: boolean }) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'gap-1.5 font-medium',
                isActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400'
                    : 'text-muted-foreground',
            )}
        >
            <span
                className={cn(
                    'size-1.5 rounded-full',
                    isActive ? 'bg-emerald-500' : 'bg-muted-foreground/50',
                )}
            />
            {isActive ? __('Active') : __('Inactive')}
        </Badge>
    );
}

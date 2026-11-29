import { KeyRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Account } from '@/types/account';

const sizes = {
    sm: { box: 'size-8', icon: 'size-4' },
    md: { box: 'size-9', icon: 'size-4' },
    lg: { box: 'size-16', icon: 'size-7' },
};

/**
 * The account's logo, or a key icon when it has none.
 */
export function AccountLogo({
    account,
    size = 'md',
    className,
}: {
    account: Pick<Account, 'name' | 'logo_url'>;
    size?: keyof typeof sizes;
    className?: string;
}) {
    const { box, icon } = sizes[size];

    if (account.logo_url) {
        return (
            <img
                src={account.logo_url}
                alt={account.name}
                className={cn(
                    box,
                    'shrink-0 rounded-md border bg-card object-contain p-0.5',
                    className,
                )}
            />
        );
    }

    return (
        <span
            className={cn(
                box,
                'flex shrink-0 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary',
                className,
            )}
        >
            <KeyRound className={icon} />
        </span>
    );
}

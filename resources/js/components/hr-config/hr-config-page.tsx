import { Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Award,
    BadgeCheck,
    CloudDownload,
    FileSignature,
    KeyRound,
    Layers,
    Plus,
    Search,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/use-debounce';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { index as accountsIndex } from '@/routes/accounts';
import { index as employeeRanksIndex } from '@/routes/employee-ranks';
import { index as employeeTypesIndex } from '@/routes/employee-types';
import { index as employeesIndex } from '@/routes/employees';
import { index as employmentContractsIndex } from '@/routes/employment-contracts';
import { index as employmentTypesIndex } from '@/routes/employment-types';
import { index as sisterAccountsIndex } from '@/routes/sister-accounts';
import type { Auth } from '@/types';

export function can(auth: Auth, ability: string): boolean {
    return (
        auth.roles.includes('super-admin') || auth.permissions.includes(ability)
    );
}

type ConfigSection = {
    title: string;
    href: string;
    icon: LucideIcon;
    permission: string;
};

function configSections(): ConfigSection[] {
    return [
        {
            title: __('Employee Types'),
            href: employeeTypesIndex().url,
            icon: BadgeCheck,
            permission: 'employment.view',
        },
        {
            title: __('Employment Contracts'),
            href: employmentContractsIndex().url,
            icon: FileSignature,
            permission: 'employment.view',
        },
        {
            title: __('Employment Types'),
            href: employmentTypesIndex().url,
            icon: Layers,
            permission: 'employment.view',
        },
        {
            title: __('Employee Ranks'),
            href: employeeRanksIndex().url,
            icon: Award,
            permission: 'hr.view',
        },
        {
            title: __('Accounts'),
            href: accountsIndex().url,
            icon: KeyRound,
            permission: 'hr.admin',
        },
        {
            title: __('SISTER Accounts'),
            href: sisterAccountsIndex().url,
            icon: CloudDownload,
            permission: 'hr.admin',
        },
    ];
}

/**
 * Debounced search box state that keeps the `search` query string in sync.
 */
export function useSearchFilter(url: string, initial?: string | null) {
    const [search, setSearch] = useState(initial ?? '');
    const debounced = useDebounce(search, 400);
    const lastSent = useRef(initial ?? '');

    useEffect(() => {
        if (debounced === lastSent.current) {
            return;
        }

        lastSent.current = debounced;
        router.get(url, debounced ? { search: debounced } : {}, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }, [debounced, url]);

    return { search, setSearch };
}

type HrConfigPageProps = {
    title: string;
    description: string;
    search: string;
    onSearchChange: (value: string) => void;
    searchPlaceholder?: string;
    actionLabel?: string;
    onAction?: () => void;
    children: ReactNode;
};

/**
 * Shared frame for the HR master-data pages: title, section tabs,
 * search toolbar and primary action.
 */
export function HrConfigPage({
    title,
    description,
    search,
    onSearchChange,
    searchPlaceholder,
    actionLabel,
    onAction,
    children,
}: HrConfigPageProps) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const currentPath = usePage().url.split('?')[0];
    const sections = configSections().filter((section) =>
        can(auth, section.permission),
    );

    return (
        <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                    <Button
                        variant="outline"
                        size="icon"
                        className="mt-0.5 size-8 shrink-0"
                        asChild
                    >
                        <Link
                            href={employeesIndex()}
                            aria-label={__('Back to Employees')}
                            title={__('Back to Employees')}
                        >
                            <ArrowLeft />
                        </Link>
                    </Button>
                    <Heading title={title} description={description} />
                </div>
                {actionLabel && onAction && (
                    <Button
                        type="button"
                        onClick={onAction}
                        className="shrink-0"
                    >
                        <Plus />
                        {actionLabel}
                    </Button>
                )}
            </div>

            <nav
                aria-label={__('HR Configuration')}
                className="-mt-4 flex gap-1 overflow-x-auto border-b"
            >
                {sections.map((section) => {
                    const active = currentPath === section.href;

                    return (
                        <Link
                            key={section.href}
                            href={section.href}
                            prefetch
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                                '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                                active
                                    ? 'border-primary text-foreground'
                                    : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
                            )}
                        >
                            <section.icon className="size-4" />
                            {section.title}
                        </Link>
                    );
                })}
            </nav>

            <div className="relative w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    type="text"
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder={searchPlaceholder ?? __('Search...')}
                    aria-label={__('Search')}
                    className="pr-9 pl-9"
                />
                {search && (
                    <button
                        type="button"
                        onClick={() => onSearchChange('')}
                        aria-label={__('Clear search')}
                        className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                        <X className="size-4" />
                    </button>
                )}
            </div>

            {children}
        </div>
    );
}

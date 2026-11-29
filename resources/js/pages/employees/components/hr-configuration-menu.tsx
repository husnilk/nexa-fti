import { Link, usePage } from '@inertiajs/react';
import {
    Award,
    Check,
    CloudDownload,
    ChevronDown,
    FileSignature,
    KeyRound,
    Layers,
    Settings,
    Tags,
    Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

export type HrConfigurationPage =
    | 'employees'
    | 'employee-types'
    | 'employment-contracts'
    | 'employment-types'
    | 'employee-ranks'
    | 'accounts'
    | 'sister-accounts';

type MenuEntry = {
    page: HrConfigurationPage;
    label: string;
    icon: ReactNode;
    href: ReturnType<typeof employeesIndex>;
    /** Shown only to holders of one of these permissions. */
    permissions: string[];
};

/**
 * The dropdown next to the add button on the employee pages and their master
 * data pages. It lists every page so each one can be reached from the others.
 * The master data pages need employment.view (ranks hr.view); Accounts and SISTER
 * Accounts need hr.admin; the menu is hidden when none of its pages is open to the user.
 */
export function HrConfigurationMenu({
    current,
}: {
    current: HrConfigurationPage;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;

    function isAllowed(entry: MenuEntry): boolean {
        return (
            auth.roles.includes('super-admin') ||
            entry.permissions.some((permission) =>
                auth.permissions.includes(permission),
            )
        );
    }

    const configuration = (
        [
            {
                page: 'employee-types',
                permissions: ['employment.view'],
                label: __('Employee Types'),
                icon: <Tags className="size-4" />,
                href: employeeTypesIndex(),
            },
            {
                page: 'employment-contracts',
                permissions: ['employment.view'],
                label: __('Employment Contracts'),
                icon: <FileSignature className="size-4" />,
                href: employmentContractsIndex(),
            },
            {
                page: 'employment-types',
                permissions: ['employment.view'],
                label: __('Employment Types'),
                icon: <Layers className="size-4" />,
                href: employmentTypesIndex(),
            },
            {
                page: 'employee-ranks',
                permissions: ['hr.view'],
                label: __('Employee Ranks'),
                icon: <Award className="size-4" />,
                href: employeeRanksIndex(),
            },
            {
                page: 'accounts',
                permissions: ['hr.admin'],
                label: __('Accounts'),
                icon: <KeyRound className="size-4" />,
                href: accountsIndex(),
            },
            {
                page: 'sister-accounts',
                permissions: ['hr.admin'],
                label: __('SISTER Accounts'),
                icon: <CloudDownload className="size-4" />,
                href: sisterAccountsIndex(),
            },
        ] satisfies MenuEntry[]
    ).filter(isAllowed);

    if (configuration.length === 0) {
        return null;
    }

    const employees: MenuEntry = {
        page: 'employees',
        label: __('Employees'),
        icon: <Users className="size-4" />,
        href: employeesIndex(),
        permissions: ['hr.view', 'hr.manage'],
    };

    function renderEntry(entry: MenuEntry) {
        const isCurrent = entry.page === current;

        return (
            <DropdownMenuItem
                key={entry.page}
                asChild
                className={cn(
                    'cursor-pointer gap-2',
                    isCurrent && 'bg-primary/10 font-medium text-primary',
                )}
            >
                <Link
                    href={entry.href}
                    aria-current={isCurrent ? 'page' : undefined}
                >
                    <span
                        className={
                            isCurrent ? 'text-primary' : 'text-muted-foreground'
                        }
                    >
                        {entry.icon}
                    </span>
                    <span className="flex-1">{entry.label}</span>
                    {isCurrent && <Check className="size-4 text-primary" />}
                </Link>
            </DropdownMenuItem>
        );
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" className="cursor-pointer gap-2">
                    <Settings className="size-4" />
                    {__('HR Configuration')}
                    <ChevronDown className="size-4 text-muted-foreground" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
                {isAllowed(employees) && (
                    <>
                        {renderEntry(employees)}
                        <DropdownMenuSeparator />
                    </>
                )}
                <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                    {__('HR Configuration')}
                </DropdownMenuLabel>
                {configuration.map(renderEntry)}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

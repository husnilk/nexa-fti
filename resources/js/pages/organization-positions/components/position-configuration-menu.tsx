import { Link } from '@inertiajs/react';
import {
    Award,
    Briefcase,
    Check,
    ChevronDown,
    Library,
    Network,
    Settings,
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
import { index as functionalPositionsIndex } from '@/routes/functional-positions';
import { index as organizationPositionsIndex } from '@/routes/organization-positions';
import { index as positionNomenclaturesIndex } from '@/routes/position-nomenclatures';
import { index as positionsIndex } from '@/routes/positions';

export type PositionConfigurationPage =
    | 'organization-positions'
    | 'positions'
    | 'position-nomenclatures'
    | 'functional-positions';

type MenuEntry = {
    page: PositionConfigurationPage;
    label: string;
    icon: ReactNode;
    href: ReturnType<typeof positionsIndex>;
};

/**
 * The dropdown next to the add button on Organization Positions and its master
 * data pages (positions, nomenclatures, functional positions), so each one can
 * be reached from the others. All of them need organization.view or
 * organization.manage, the same as the page the menu sits on.
 */
export function PositionConfigurationMenu({
    current,
}: {
    current: PositionConfigurationPage;
}) {
    const main: MenuEntry = {
        page: 'organization-positions',
        label: __('Organization Positions'),
        icon: <Network className="size-4" />,
        href: organizationPositionsIndex(),
    };

    const configuration: MenuEntry[] = [
        {
            page: 'positions',
            label: __('Positions'),
            icon: <Briefcase className="size-4" />,
            href: positionsIndex(),
        },
        {
            page: 'position-nomenclatures',
            label: __('Position Nomenclatures'),
            icon: <Library className="size-4" />,
            href: positionNomenclaturesIndex(),
        },
        {
            page: 'functional-positions',
            label: __('Functional Positions'),
            icon: <Award className="size-4" />,
            href: functionalPositionsIndex(),
        },
    ];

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
                    {__('Position Configuration')}
                    <ChevronDown className="size-4 text-muted-foreground" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
                {renderEntry(main)}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                    {__('Position Configuration')}
                </DropdownMenuLabel>
                {configuration.map(renderEntry)}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

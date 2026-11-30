import { Link } from '@inertiajs/react';
import { Search, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Page title block with description and right-aligned actions. */
export function PageHeader({
    title,
    description,
    actions,
    icon,
    children,
}: {
    title: string;
    description?: string;
    actions?: ReactNode;
    /** Shown in a tinted tile beside the title, e.g. the module's sidebar icon. */
    icon?: ReactNode;
    /** Rendered above the title, e.g. a back link. */
    children?: ReactNode;
}) {
    const heading = (
        <>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                {title}
            </h1>
            {description && (
                <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                    {description}
                </p>
            )}
        </>
    );

    return (
        <div className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
                {children}
                {icon ? (
                    <div className="flex items-center gap-4">
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-6">
                            {icon}
                        </span>
                        <div className="min-w-0">{heading}</div>
                    </div>
                ) : (
                    heading
                )}
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2">
                    {actions}
                </div>
            )}
        </div>
    );
}

/** Horizontal strip of key figures, separated by dividers. */
export function StatGroup({
    children,
    columns = 3,
}: {
    children: ReactNode;
    columns?: 3 | 4;
}) {
    if (columns === 4) {
        return (
            <div className="grid gap-px overflow-hidden rounded-lg border bg-border shadow-xs sm:grid-cols-2 lg:grid-cols-4 [&>*]:bg-card">
                {children}
            </div>
        );
    }

    return (
        <div className="grid divide-y rounded-lg border bg-card shadow-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {children}
        </div>
    );
}

/** Key figure used inside a StatGroup. */
export function Stat({
    label,
    value,
    hint,
    icon,
}: {
    label: string;
    value: ReactNode;
    hint?: ReactNode;
    icon: ReactNode;
}) {
    return (
        <div className="flex items-center gap-4 p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                {icon}
            </span>
            <div className="min-w-0">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {label}
                </p>
                <p className="mt-0.5 truncate text-2xl font-semibold text-foreground tabular-nums">
                    {value}
                </p>
                {hint && (
                    <p className="truncate text-xs text-muted-foreground">
                        {hint}
                    </p>
                )}
            </div>
        </div>
    );
}

export function StatusPill({ active }: { active: boolean }) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium',
                active
                    ? 'border-primary/20 bg-primary/10 text-primary'
                    : 'border-border bg-muted text-muted-foreground',
            )}
        >
            <span
                className={cn(
                    'size-1.5 rounded-full',
                    active ? 'bg-primary' : 'bg-muted-foreground/60',
                )}
            />
            {active ? __('Active') : __('Inactive')}
        </span>
    );
}

/** Search field with a leading icon and a clear button. */
export function SearchInput({
    value,
    onChange,
    placeholder,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
}) {
    return (
        <div className="relative w-full md:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
                type="search"
                placeholder={placeholder}
                className="bg-background pr-9 pl-9"
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />
            {value && (
                <button
                    type="button"
                    onClick={() => onChange('')}
                    aria-label={__('Clear search')}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                >
                    <X className="size-4" />
                </button>
            )}
        </div>
    );
}

/** Tab-style toggle between a small set of filter values. */
export function SegmentedControl<T extends string>({
    value,
    onChange,
    options,
}: {
    value: T;
    onChange: (value: T) => void;
    options: { value: T; label: string; count?: number }[];
}) {
    return (
        <div
            role="tablist"
            className="inline-flex self-start rounded-md border bg-muted p-0.5 md:self-auto"
        >
            {options.map((option) => {
                const isSelected = value === option.value;

                return (
                    <button
                        key={option.value}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => onChange(option.value)}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-sm font-medium transition-colors',
                            isSelected
                                ? 'bg-background text-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {option.label}
                        {option.count !== undefined && (
                            <span
                                className={cn(
                                    'rounded-sm px-1.5 text-xs tabular-nums',
                                    isSelected
                                        ? 'bg-primary/10 text-primary'
                                        : 'bg-background/60',
                                )}
                            >
                                {option.count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}

/** Card wrapping a data table: a toolbar on top and a footer below. */
export function TableCard({
    toolbar,
    footer,
    children,
}: {
    toolbar?: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="overflow-hidden rounded-lg border bg-card shadow-xs">
            {toolbar && (
                <div className="flex flex-col gap-3 border-b px-4 py-3 md:flex-row md:items-center md:justify-between">
                    {toolbar}
                </div>
            )}
            <div className="overflow-x-auto">{children}</div>
            {footer && (
                <div className="border-t bg-muted/40 px-6 py-3 text-xs text-muted-foreground">
                    {footer}
                </div>
            )}
        </div>
    );
}

/** Card with a titled header bar and an optional action on the right. */
export function SectionCard({
    title,
    icon,
    action,
    children,
    flush = false,
}: {
    title: string;
    icon: ReactNode;
    action?: ReactNode;
    children: ReactNode;
    /** Drop the body padding, for tables and lists that run edge to edge. */
    flush?: boolean;
}) {
    return (
        <section className="overflow-hidden rounded-lg border bg-card text-card-foreground shadow-xs">
            <header className="flex min-h-14 items-center justify-between gap-3 border-b bg-muted/40 px-6 py-3">
                <h2 className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                    <span className="text-primary">{icon}</span>
                    {title}
                </h2>
                {action}
            </header>
            <div className={flush ? '' : 'p-6'}>{children}</div>
        </section>
    );
}

/** A labelled number, used for grade, job value, CG and SKP point. */
export function Metric({ label, value }: { label: string; value: ReactNode }) {
    return (
        <div className="bg-card px-6 py-4">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </p>
            <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {value}
            </p>
        </div>
    );
}

export function EmptyState({
    icon,
    title,
    description,
    action,
}: {
    icon: ReactNode;
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center px-6 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                {icon}
            </div>
            <p className="mt-4 font-medium text-foreground">{title}</p>
            {description && (
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    {description}
                </p>
            )}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export const tableHeadRowClass =
    'border-b bg-muted/50 text-xs font-medium tracking-wide text-muted-foreground uppercase';

export const tableRowClass =
    'group cursor-pointer transition-colors hover:bg-muted/50';

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

/** A page of a Laravel length-aware paginator, as Inertia receives it. */
export type Paginated<T> = {
    data: T[];
    links: PaginationLink[];
    from: number | null;
    to: number | null;
    total: number;
};

function paginationLabel(label: string): string {
    return label.replace('&laquo;', '«').replace('&raquo;', '»');
}

/**
 * Table footer for a paginated list: a rows-per-page choice, the range shown
 * and the page links.
 */
export function PaginationFooter({
    page,
    perPage,
    perPageOptions,
    onPerPageChange,
}: {
    page: Paginated<unknown>;
    perPage: number;
    perPageOptions: number[];
    onPerPageChange: (perPage: number) => void;
}) {
    return (
        <div className="flex w-full flex-col items-center justify-between gap-3 sm:flex-row">
            <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                    <span>{__('Rows per page')}</span>
                    <Select
                        value={String(perPage)}
                        onValueChange={(value) =>
                            onPerPageChange(Number(value))
                        }
                    >
                        <SelectTrigger
                            size="sm"
                            className="w-20 bg-background"
                            aria-label={__('Rows per page')}
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {perPageOptions.map((option) => (
                                <SelectItem key={option} value={String(option)}>
                                    {option}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                {page.total > 0 && (
                    <span>
                        {__('Showing :from–:to of :total', {
                            from: page.from ?? 0,
                            to: page.to ?? 0,
                            total: page.total,
                        })}
                    </span>
                )}
            </div>
            {page.links.length > 3 && (
                <div className="flex flex-wrap gap-1">
                    {page.links.map((link, i) =>
                        link.url ? (
                            <Button
                                key={i}
                                asChild
                                variant={link.active ? 'default' : 'outline'}
                                size="sm"
                                className="cursor-pointer"
                            >
                                <Link
                                    href={link.url}
                                    preserveScroll
                                    preserveState
                                >
                                    {paginationLabel(link.label)}
                                </Link>
                            </Button>
                        ) : (
                            <Button
                                key={i}
                                variant="outline"
                                size="sm"
                                disabled
                            >
                                {paginationLabel(link.label)}
                            </Button>
                        ),
                    )}
                </div>
            )}
        </div>
    );
}

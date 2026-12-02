import { __, intlLocale } from '@/lib/i18n';
import type { Auth } from '@/types';

const dateFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
});

/**
 * Whether the signed-in user holds the given permission (super-admins hold all).
 */
export function can(auth: Auth | undefined, ability: string): boolean {
    return (
        !!auth?.roles?.includes('super-admin') ||
        !!auth?.permissions?.includes(ability)
    );
}

/**
 * Format an API date (`2024-01-31` or a full ISO string) for display.
 */
export function formatDate(value?: string | null): string {
    if (!value) {
        return '—';
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

/**
 * Format a start/end pair, treating a missing end as an ongoing period.
 */
export function formatDateRange(start: string, end?: string | null): string {
    return `${formatDate(start)} – ${end ? formatDate(end) : __('Now')}`;
}

/**
 * Normalise an API date into the `YYYY-MM-DD` value a date input expects.
 */
export function toDateInput(value?: string | null): string {
    return value ? value.substring(0, 10) : '';
}

/**
 * Public URL of a file stored on the `public` disk.
 */
export function storageUrl(path: string): string {
    return `/storage/${path}`;
}

export const genderLabels: Record<string, string> = {
    male: __('Male'),
    female: __('Female'),
};

export const maritalStatusLabels: Record<string, string> = {
    Married: __('Married'),
    'Not Married': __('Not Married'),
    Single: __('Not Married'),
    Divorce: __('Divorce'),
    Divorced: __('Divorce'),
};

export const relationshipLabels: Record<string, string> = {
    spouse: __('Spouse'),
    child: __('Child'),
    parent: __('Father/Mother'),
    sibling: __('Sibling'),
    other: __('Other'),
};

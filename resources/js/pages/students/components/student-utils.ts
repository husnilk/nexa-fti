import { __ } from '@/lib/i18n';
import type { StudentStatus } from '@/types/student';

export const studentStatuses: StudentStatus[] = [
    'active',
    'inactive',
    'graduated',
    'withdrawn',
    'on_leave',
];

export const studentStatusLabels: Record<StudentStatus, string> = {
    active: __('Active'),
    inactive: __('Inactive'),
    graduated: __('Graduated'),
    withdrawn: __('Withdrawn'),
    on_leave: __('On Leave'),
};

export const religionLabels: Record<string, string> = {
    Islam: __('Islam'),
    Kristen: __('Protestant'),
    Katolik: __('Catholic'),
    Hindu: __('Hindu'),
    Budha: __('Buddhist'),
    Konghucu: __('Confucian'),
    Lainnya: __('Other'),
};

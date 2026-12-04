import { MoreHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type {
    CommitteeApprovalStatus,
    CommitteeDocumentType,
    CommitteeMember,
    CommitteeStatus,
    CommitteeTaskPriority,
    CommitteeTaskStatus,
} from '@/types';

/** Untranslated labels; pass them through `__()` when rendering. */
export const committeeStatusLabels: Record<CommitteeStatus, string> = {
    draft: 'Draft',
    active: 'Active',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

export const committeeStatuses = Object.keys(
    committeeStatusLabels,
) as CommitteeStatus[];

export const taskStatusLabels: Record<CommitteeTaskStatus, string> = {
    open: 'Open',
    in_progress: 'In progress',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

export const taskStatuses = Object.keys(
    taskStatusLabels,
) as CommitteeTaskStatus[];

export const priorityLabels: Record<CommitteeTaskPriority, string> = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
};

export const priorities = Object.keys(
    priorityLabels,
) as CommitteeTaskPriority[];

export const approvalStatusLabels: Record<CommitteeApprovalStatus, string> = {
    draft: 'Draft',
    submitted: 'Submitted',
    approved: 'Approved',
    rejected: 'Rejected',
};

export const approvalStatuses = Object.keys(
    approvalStatusLabels,
) as CommitteeApprovalStatus[];

export const documentTypeLabels: Record<CommitteeDocumentType, string> = {
    proposal: 'Proposal',
    tor: 'TOR (Terms of Reference)',
    budget: 'Budget Sheet',
    report: 'Activity Report',
    photo: 'Photo Documentation',
    certificate: 'Certificate',
    other: 'Other',
};

export const documentTypes = Object.keys(
    documentTypeLabels,
) as CommitteeDocumentType[];

type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

const tones: Record<Tone, { badge: string; dot: string }> = {
    neutral: {
        badge: 'border-border bg-muted text-muted-foreground',
        dot: 'bg-muted-foreground',
    },
    primary: {
        badge: 'border-primary/20 bg-primary/10 text-primary',
        dot: 'bg-primary',
    },
    success: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    warning: {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    danger: {
        badge: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400',
        dot: 'bg-red-500',
    },
};

/** The outlined, dotted badge the employee pages use. */
function ToneBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
    const style = tones[tone];

    return (
        <Badge
            variant="outline"
            className={cn('gap-1.5 font-medium', style.badge)}
        >
            <span className={cn('size-1.5 rounded-full', style.dot)} />
            {children}
        </Badge>
    );
}

const committeeTones: Record<CommitteeStatus, Tone> = {
    draft: 'warning',
    active: 'primary',
    completed: 'success',
    cancelled: 'neutral',
};

export function CommitteeStatusBadge({ status }: { status: CommitteeStatus }) {
    return (
        <ToneBadge tone={committeeTones[status] ?? 'neutral'}>
            {__(committeeStatusLabels[status] ?? status)}
        </ToneBadge>
    );
}

const taskTones: Record<CommitteeTaskStatus, Tone> = {
    open: 'neutral',
    in_progress: 'primary',
    completed: 'success',
    cancelled: 'danger',
};

export function TaskStatusBadge({ status }: { status: CommitteeTaskStatus }) {
    return (
        <ToneBadge tone={taskTones[status] ?? 'neutral'}>
            {__(taskStatusLabels[status] ?? status)}
        </ToneBadge>
    );
}

const priorityTones: Record<CommitteeTaskPriority, Tone> = {
    low: 'neutral',
    medium: 'warning',
    high: 'danger',
};

export function PriorityBadge({
    priority,
}: {
    priority: CommitteeTaskPriority;
}) {
    return (
        <ToneBadge tone={priorityTones[priority] ?? 'neutral'}>
            {__(priorityLabels[priority] ?? priority)}
        </ToneBadge>
    );
}

const approvalTones: Record<CommitteeApprovalStatus, Tone> = {
    draft: 'neutral',
    submitted: 'warning',
    approved: 'success',
    rejected: 'danger',
};

export function ApprovalStatusBadge({
    status,
}: {
    status: CommitteeApprovalStatus;
}) {
    return (
        <ToneBadge tone={approvalTones[status] ?? 'neutral'}>
            {__(approvalStatusLabels[status] ?? status)}
        </ToneBadge>
    );
}

/** A member's display name: the staff member's, or the outsider's. */
export function memberName(member: CommitteeMember | undefined): string {
    if (!member) {
        return '—';
    }

    return member.user?.name ?? member.external_name ?? __('Unknown');
}

/** A whole percentage from a decimal string such as "45.00". */
export function percent(value: string | number | null | undefined): number {
    return Math.round(Number(value ?? 0));
}

/** A thin progress bar with its percentage. */
export function ProgressBar({ value }: { value: number }) {
    const width = Math.min(100, Math.max(0, value));

    return (
        <div className="flex items-center gap-2">
            <div className="h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-muted">
                <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${width}%` }}
                />
            </div>
            <span className="w-9 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                {width}%
            </span>
        </div>
    );
}

export type RowAction = {
    label: string;
    icon: ReactNode;
    onSelect: () => void;
    destructive?: boolean;
};

/** The "…" menu on a row; destructive actions sit below a separator. */
export function RowMenu({
    actions,
    className,
}: {
    actions: RowAction[];
    className?: string;
}) {
    const regular = actions.filter((action) => !action.destructive);
    const destructive = actions.filter((action) => action.destructive);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={__('Actions')}
                    onClick={(e) => e.stopPropagation()}
                    className={cn(
                        'size-8 cursor-pointer text-muted-foreground',
                        className,
                    )}
                >
                    <MoreHorizontal className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
                {regular.map((action) => (
                    <DropdownMenuItem
                        key={action.label}
                        onSelect={action.onSelect}
                        className="cursor-pointer"
                    >
                        {action.icon}
                        {action.label}
                    </DropdownMenuItem>
                ))}
                {regular.length > 0 && destructive.length > 0 && (
                    <DropdownMenuSeparator />
                )}
                {destructive.map((action) => (
                    <DropdownMenuItem
                        key={action.label}
                        onSelect={action.onSelect}
                        className="cursor-pointer text-destructive focus:text-destructive"
                    >
                        {action.icon}
                        {action.label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

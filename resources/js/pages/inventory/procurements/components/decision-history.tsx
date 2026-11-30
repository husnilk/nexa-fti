import { CircleCheck, CircleX } from 'lucide-react';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { InventoryPerson } from '@/types';
import { formatDateTime } from './workflow-utils';

/** One approval or rejection, whichever workflow it came from. */
export type Decision = {
    id: string;
    status: 'approved' | 'rejected';
    notes: string | null;
    at: string | null;
    approver: InventoryPerson | null;
};

/** Who approved or rejected a procurement or request, newest first. */
export function DecisionHistory({
    decisions,
    emptyText,
}: {
    decisions: Decision[];
    emptyText: string;
}) {
    if (decisions.length === 0) {
        return (
            <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                {emptyText}
            </p>
        );
    }

    return (
        <ol className="divide-y">
            {decisions.map((decision) => {
                const approved = decision.status === 'approved';

                return (
                    <li key={decision.id} className="flex gap-3 px-6 py-4">
                        <span
                            className={cn(
                                'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full',
                                approved
                                    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                                    : 'bg-destructive/10 text-destructive',
                            )}
                        >
                            {approved ? (
                                <CircleCheck className="size-4" />
                            ) : (
                                <CircleX className="size-4" />
                            )}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1 text-sm">
                            <p className="text-foreground">
                                {approved
                                    ? __('Approved by :name', {
                                          name:
                                              decision.approver?.name ??
                                              __('Unknown'),
                                      })
                                    : __('Rejected by :name', {
                                          name:
                                              decision.approver?.name ??
                                              __('Unknown'),
                                      })}
                            </p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                                {formatDateTime(decision.at)}
                            </p>
                            {decision.notes && (
                                <p className="rounded-md bg-muted/50 px-3 py-2 text-sm whitespace-pre-line text-foreground">
                                    {decision.notes}
                                </p>
                            )}
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

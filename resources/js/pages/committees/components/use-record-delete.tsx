import { router } from '@inertiajs/react';
import { useState } from 'react';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';

type DeleteTarget = { url: string; title: string; description: string };

/**
 * One confirmation dialog shared by every removable record on a page. Call
 * `confirm` with the record's delete URL and wording, and render `dialog`.
 */
export function useRecordDelete() {
    const [target, setTarget] = useState<DeleteTarget | null>(null);
    const [processing, setProcessing] = useState(false);

    function destroy(): void {
        if (!target) {
            return;
        }

        router.delete(target.url, {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => {
                setProcessing(false);
                setTarget(null);
            },
        });
    }

    const dialog = (
        <ConfirmDeleteDialog
            open={target !== null}
            title={target?.title ?? ''}
            description={target?.description ?? ''}
            processing={processing}
            onCancel={() => setTarget(null)}
            onConfirm={destroy}
        />
    );

    return { confirm: setTarget, dialog };
}

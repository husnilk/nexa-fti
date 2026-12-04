import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';

/** The "Add Record" button in the header of each card of the employee page. */
export function AddRecordButton({ onClick }: { onClick: () => void }) {
    return (
        <Button
            size="sm"
            variant="outline"
            className="cursor-pointer gap-1.5"
            onClick={onClick}
        >
            <Plus className="size-3.5" />
            {__('Add Record')}
        </Button>
    );
}

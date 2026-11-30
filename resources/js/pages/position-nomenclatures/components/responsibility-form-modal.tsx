import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import PositionNomenclatureResponsibilityController from '@/actions/App/Http/Controllers/Acl/PositionNomenclatureResponsibilityController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import type { NomenclatureResponsibility } from './nomenclature-types';

/** Add or edit one duty of a nomenclature. Mount with a fresh `key` per open. */
export function ResponsibilityFormModal({
    open,
    onOpenChange,
    nomenclatureId,
    responsibility,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    nomenclatureId: string;
    responsibility: NomenclatureResponsibility | null;
}) {
    const isEdit = responsibility !== null;
    const { data, setData, post, patch, processing, errors } = useForm({
        position_nomenclature_id: nomenclatureId,
        name: responsibility?.name ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (responsibility) {
            patch(
                PositionNomenclatureResponsibilityController.update.url(
                    responsibility.id,
                ),
                options,
            );
        } else {
            post(
                PositionNomenclatureResponsibilityController.store.url(),
                options,
            );
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? __('Edit Duty') : __('Add Duty')}
                        </DialogTitle>
                        <DialogDescription>
                            {__('A key responsibility of this position.')}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="nomenclature-duty">
                            {__('Duty / Responsibility Name')}
                        </Label>
                        <Textarea
                            id="nomenclature-duty"
                            rows={3}
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            maxLength={255}
                            autoFocus
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            disabled={processing || data.name.trim() === ''}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Duty')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

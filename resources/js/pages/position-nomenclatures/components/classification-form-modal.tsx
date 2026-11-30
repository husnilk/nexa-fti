import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import PositionNomenclatureClassificationController from '@/actions/App/Http/Controllers/Acl/PositionNomenclatureClassificationController';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import type { NomenclatureClassification } from './nomenclature-types';

/** Add or edit a classification of a nomenclature. Mount with a fresh `key` per open. */
export function ClassificationFormModal({
    open,
    onOpenChange,
    nomenclatureId,
    classification,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    nomenclatureId: string;
    classification: NomenclatureClassification | null;
}) {
    const isEdit = classification !== null;
    const { data, setData, post, patch, processing, errors } = useForm({
        position_nomenclature_id: nomenclatureId,
        name: classification?.name ?? '',
        description: classification?.description ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (classification) {
            patch(
                PositionNomenclatureClassificationController.update.url(
                    classification.id,
                ),
                options,
            );
        } else {
            post(
                PositionNomenclatureClassificationController.store.url(),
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
                            {isEdit
                                ? __('Edit Classification')
                                : __('Add Classification')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'A grouping staff can be classified under for this nomenclature.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="nomenclature-classification-name">
                            {__('Classification Name')}
                        </Label>
                        <Input
                            id="nomenclature-classification-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder={__('e.g. Technical')}
                            maxLength={255}
                            autoFocus
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="nomenclature-classification-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="nomenclature-classification-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                        <InputError message={errors.description} />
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
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Classification')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

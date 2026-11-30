import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import PositionNomenclatureController from '@/actions/App/Http/Controllers/Acl/PositionNomenclatureController';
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
import type { PositionNomenclature } from './nomenclature-types';

/** Add or edit a position nomenclature. Mount with a fresh `key` per open. */
export function NomenclatureFormModal({
    open,
    onOpenChange,
    nomenclature,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    nomenclature: PositionNomenclature | null;
}) {
    const isEdit = nomenclature !== null;
    const { data, setData, post, patch, processing, errors } = useForm({
        name: nomenclature?.name ?? '',
        grade: String(nomenclature?.grade ?? 0),
        qualification: nomenclature?.qualification ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (nomenclature) {
            patch(
                PositionNomenclatureController.update.url(nomenclature.id),
                options,
            );
        } else {
            post(PositionNomenclatureController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Position Nomenclature')
                                : __('Add Position Nomenclature')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Standard job titles for staff, with their grade and required qualification.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-[1fr_8rem]">
                        <div className="grid gap-2">
                            <Label htmlFor="nomenclature-name">
                                {__('Name')}
                            </Label>
                            <Input
                                id="nomenclature-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder={__('e.g. Computer Administrator')}
                                maxLength={255}
                                autoFocus
                                required
                            />
                            <InputError message={errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="nomenclature-grade">
                                {__('Grade')}
                            </Label>
                            <Input
                                id="nomenclature-grade"
                                type="number"
                                min={0}
                                inputMode="numeric"
                                value={data.grade}
                                onChange={(e) =>
                                    setData('grade', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.grade} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="nomenclature-qualification">
                            {__('Qualification')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="nomenclature-qualification"
                            rows={3}
                            value={data.qualification}
                            onChange={(e) =>
                                setData('qualification', e.target.value)
                            }
                            placeholder={__(
                                'e.g. Bachelor degree in Computer Science',
                            )}
                        />
                        <InputError message={errors.qualification} />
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
                            disabled={
                                processing ||
                                data.name.trim() === '' ||
                                data.grade === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Position Nomenclature')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

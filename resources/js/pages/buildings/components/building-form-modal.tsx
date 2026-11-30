import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import BuildingController from '@/actions/App/Http/Controllers/BuildingController';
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
import type { BuildingRow } from '@/types';

/** Add or edit a building. Mount with a fresh `key` per open. */
export function BuildingFormModal({
    open,
    onOpenChange,
    building,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    building: BuildingRow | null;
}) {
    const isEdit = building !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        name: building?.name ?? '',
        code: building?.code ?? '',
        description: building?.description ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (building) {
            put(BuildingController.update.url(building.id), options);
        } else {
            post(BuildingController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? __('Edit Building') : __('Add Building')}
                        </DialogTitle>
                        <DialogDescription>
                            {__('Campus buildings that rooms belong to.')}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-[2fr_1fr]">
                        <div className="grid gap-2">
                            <Label htmlFor="building-name">
                                {__('Building Name')}
                            </Label>
                            <Input
                                id="building-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder={__('e.g. Science Center')}
                                maxLength={255}
                                autoFocus
                                required
                            />
                            <InputError message={errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="building-code">{__('Code')}</Label>
                            <Input
                                id="building-code"
                                value={data.code}
                                onChange={(e) =>
                                    setData('code', e.target.value)
                                }
                                placeholder={__('e.g. SC-01')}
                                className="font-mono"
                                maxLength={50}
                                required
                            />
                            <InputError message={errors.code} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="building-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="building-description"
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
                            disabled={
                                processing ||
                                data.name.trim() === '' ||
                                data.code.trim() === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Building')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

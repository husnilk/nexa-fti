import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import PositionController from '@/actions/App/Http/Controllers/Acl/PositionController';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import type { Position, PositionOption } from '@/types/position';

const NO_PARENT = 'none';

const scoreFields = [
    { key: 'grade', label: 'Grade' },
    { key: 'job_value', label: 'Job Value' },
    { key: 'cg', label: 'CG' },
    { key: 'skp_point', label: 'SKP Point' },
] as const;

/**
 * Add or edit a master position: its place in the hierarchy, its default
 * scores and whether it is in use. Mount with a fresh `key` per open.
 */
export function PositionFormModal({
    open,
    onOpenChange,
    position,
    parentPositions,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    position: Position | null;
    /** Positions it can sit under; the position itself is left out. */
    parentPositions: PositionOption[];
}) {
    const isEdit = position !== null;
    const { data, setData, transform, post, patch, processing, errors } =
        useForm({
            name: position?.name ?? '',
            parent_id: position?.parent_id ?? NO_PARENT,
            grade: String(position?.grade ?? 0),
            job_value: String(position?.job_value ?? 0),
            cg: String(position?.cg ?? 0),
            skp_point: String(position?.skp_point ?? 0),
            is_active: position ? Boolean(position.is_active) : true,
            qualification: position?.qualification ?? '',
            description: position?.description ?? '',
        });

    transform((form) => ({
        ...form,
        parent_id: form.parent_id === NO_PARENT ? null : form.parent_id,
        is_active: form.is_active ? 1 : 0,
    }));

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (position) {
            patch(PositionController.update.url(position.id), options);
        } else {
            post(PositionController.store.url(), options);
        }
    }

    const parentOptions = parentPositions.filter(
        (option) => option.id !== position?.id,
    );

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? __('Edit Position') : __('Add Position')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Manage structural positions, hierarchy, and scoring metrics.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="position-name">{__('Name')}</Label>
                            <Input
                                id="position-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                maxLength={255}
                                autoFocus
                                required
                            />
                            <InputError message={errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="position-parent">
                                {__('Parent Position')}
                            </Label>
                            <Select
                                value={data.parent_id}
                                onValueChange={(value) =>
                                    setData('parent_id', value)
                                }
                            >
                                <SelectTrigger id="position-parent">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NO_PARENT}>
                                        {__('None (top level)')}
                                    </SelectItem>
                                    {parentOptions.map((option) => (
                                        <SelectItem
                                            key={option.id}
                                            value={option.id}
                                        >
                                            {option.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.parent_id} />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
                        {scoreFields.map((field) => (
                            <div key={field.key} className="grid gap-2">
                                <Label htmlFor={`position-${field.key}`}>
                                    {__(field.label)}
                                </Label>
                                <Input
                                    id={`position-${field.key}`}
                                    type="number"
                                    min={0}
                                    inputMode="numeric"
                                    value={data[field.key]}
                                    onChange={(e) =>
                                        setData(field.key, e.target.value)
                                    }
                                    required
                                />
                                <InputError message={errors[field.key]} />
                            </div>
                        ))}
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="position-qualification">
                            {__('Qualification')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="position-qualification"
                            rows={2}
                            value={data.qualification}
                            onChange={(e) =>
                                setData('qualification', e.target.value)
                            }
                        />
                        <InputError message={errors.qualification} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="position-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="position-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="flex items-center justify-between gap-4 rounded-md border px-3 py-3">
                        <div className="grid gap-1">
                            <Label htmlFor="position-active">
                                {__('Active')}
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Inactive positions stay on record but are not offered for new assignments.',
                                )}
                            </p>
                        </div>
                        <Switch
                            id="position-active"
                            checked={data.is_active}
                            onCheckedChange={(checked) =>
                                setData('is_active', checked)
                            }
                        />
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
                            {isEdit ? __('Save Changes') : __('Add Position')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

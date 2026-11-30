import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import FunctionalPositionController from '@/actions/App/Http/Controllers/Acl/FunctionalPositionController';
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';

export type FunctionalPosition = {
    id: string;
    name: string;
    code: string;
    description: string | null;
    level: number;
    grade: number;
    job_value: number;
    is_active: boolean;
    created_at: string;
    histories_count?: number;
    lecturers_count?: number;
};

/** How many lecturers and employee histories reference a functional position. */
export function usageOf(position: FunctionalPosition): number {
    return (position.histories_count ?? 0) + (position.lecturers_count ?? 0);
}

/** Add or edit a functional position. Mount with a fresh `key` per open. */
export function FunctionalPositionFormModal({
    open,
    onOpenChange,
    functionalPosition,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    functionalPosition: FunctionalPosition | null;
}) {
    const isEdit = functionalPosition !== null;
    const { data, setData, post, patch, processing, errors } = useForm({
        name: functionalPosition?.name ?? '',
        code: functionalPosition?.code ?? '',
        level: String(functionalPosition?.level ?? 0),
        grade: String(functionalPosition?.grade ?? 0),
        job_value: String(functionalPosition?.job_value ?? 0),
        is_active: functionalPosition?.is_active ?? true,
        description: functionalPosition?.description ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (functionalPosition) {
            patch(
                FunctionalPositionController.update.url(functionalPosition.id),
                options,
            );
        } else {
            post(FunctionalPositionController.store.url(), options);
        }
    }

    const numberFields = [
        { key: 'level', label: __('Level') },
        { key: 'grade', label: __('Grade') },
        { key: 'job_value', label: __('Job Value') },
    ] as const;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Functional Position')
                                : __('Add Functional Position')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Functional (jabatan fungsional) positions with their level, grade and job value.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-[1fr_2fr]">
                        <div className="grid gap-2">
                            <Label htmlFor="functional-position-code">
                                {__('Code')}
                            </Label>
                            <Input
                                id="functional-position-code"
                                value={data.code}
                                onChange={(e) =>
                                    setData('code', e.target.value)
                                }
                                placeholder={__('e.g. LK')}
                                className="font-mono"
                                maxLength={255}
                                autoFocus
                                required
                            />
                            <InputError message={errors.code} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="functional-position-name">
                                {__('Name')}
                            </Label>
                            <Input
                                id="functional-position-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder={__('e.g. Lektor Kepala')}
                                maxLength={255}
                                required
                            />
                            <InputError message={errors.name} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-3">
                        {numberFields.map((field) => (
                            <div key={field.key} className="grid gap-2">
                                <Label
                                    htmlFor={`functional-position-${field.key}`}
                                >
                                    {field.label}
                                </Label>
                                <Input
                                    id={`functional-position-${field.key}`}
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
                        <Label htmlFor="functional-position-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="functional-position-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="flex items-start justify-between gap-4 rounded-md border px-3 py-3">
                        <div className="grid gap-1">
                            <Label
                                htmlFor="functional-position-active"
                                className="cursor-pointer"
                            >
                                {__('Active')}
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Inactive positions stay on record but are not offered for new assignments.',
                                )}
                            </p>
                        </div>
                        <Switch
                            id="functional-position-active"
                            checked={data.is_active}
                            onCheckedChange={(checked) =>
                                setData('is_active', checked)
                            }
                        />
                    </div>
                    <InputError message={errors.is_active} />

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
                                data.code.trim() === '' ||
                                data.name.trim() === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Functional Position')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

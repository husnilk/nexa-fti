import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import PositionResponsibilityController from '@/actions/App/Http/Controllers/Acl/PositionResponsibilityController';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import type { PositionResponsibility } from '@/types/position';

/**
 * Add or edit one of a position's responsibilities. A new one is placed after
 * the last. Mount with a fresh `key` per open.
 */
export function ResponsibilityFormModal({
    open,
    onOpenChange,
    positionId,
    responsibility,
    nextOrder,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    positionId: string;
    responsibility: PositionResponsibility | null;
    nextOrder: number;
}) {
    const isEdit = responsibility !== null;
    const { data, setData, post, patch, processing, errors } = useForm({
        position_id: positionId,
        title: responsibility?.title ?? '',
        description: responsibility?.description ?? '',
        type: responsibility?.type ?? 'primary',
        order: String(responsibility?.order ?? nextOrder),
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (responsibility) {
            patch(
                PositionResponsibilityController.update.url(responsibility.id),
                options,
            );
        } else {
            post(PositionResponsibilityController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Responsibility')
                                : __('Add Responsibility')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'A duty this position carries. Primary duties are listed first.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="responsibility-title">
                            {__('Title')}
                        </Label>
                        <Input
                            id="responsibility-title"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            maxLength={255}
                            autoFocus
                            required
                        />
                        <InputError message={errors.title} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="responsibility-type">
                                {__('Type')}
                            </Label>
                            <Select
                                value={data.type}
                                onValueChange={(value) =>
                                    setData(
                                        'type',
                                        value as PositionResponsibility['type'],
                                    )
                                }
                            >
                                <SelectTrigger id="responsibility-type">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="primary">
                                        {__('Primary')}
                                    </SelectItem>
                                    <SelectItem value="secondary">
                                        {__('Secondary')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <InputError message={errors.type} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="responsibility-order">
                                {__('Order')}
                            </Label>
                            <Input
                                id="responsibility-order"
                                type="number"
                                min={0}
                                inputMode="numeric"
                                value={data.order}
                                onChange={(e) =>
                                    setData('order', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.order} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="responsibility-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="responsibility-description"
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
                            disabled={processing || data.title.trim() === ''}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Responsibility')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

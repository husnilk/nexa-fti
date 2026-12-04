import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import LeaveTypeController from '@/actions/App/Http/Controllers/Hr/LeaveTypeController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import type { LeaveType } from '@/types';
import type { LeaveQuotaUnit } from '@/types/leave';

/** Add or edit a leave type. Mount with a fresh `key` per open. */
export function LeaveTypeFormModal({
    open,
    onOpenChange,
    leaveType,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    leaveType: LeaveType | null;
}) {
    const isEdit = leaveType !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        code: leaveType?.code ?? '',
        name: leaveType?.name ?? '',
        default_quota: String(leaveType?.default_quota ?? 12),
        unit_quota: (leaveType?.unit_quota ?? 'DAYS') as LeaveQuotaUnit,
        max_quota: String(leaveType?.max_quota ?? 12),
        rollover_quota: String(leaveType?.rollover_quota ?? 0),
        description: leaveType?.description ?? '',
        requires_attachment: leaveType?.requires_attachment ?? false,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (leaveType) {
            put(LeaveTypeController.update.url(leaveType.id), options);
        } else {
            post(LeaveTypeController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Leave Type')
                                : __('Add Leave Type')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Manage different types of leave and their default quotas.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="leave-type-code">
                                {__('Code')}
                            </Label>
                            <Input
                                id="leave-type-code"
                                value={data.code}
                                onChange={(e) =>
                                    setData('code', e.target.value)
                                }
                                placeholder={__('e.g. CT')}
                                className="font-mono"
                                maxLength={50}
                                autoFocus
                                required
                            />
                            <InputError message={errors.code} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="leave-type-unit">
                                {__('Quota Unit')}
                            </Label>
                            <Select
                                value={data.unit_quota}
                                onValueChange={(value: LeaveQuotaUnit) =>
                                    setData('unit_quota', value)
                                }
                            >
                                <SelectTrigger id="leave-type-unit">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="DAYS">
                                        {__('Days')}
                                    </SelectItem>
                                    <SelectItem value="MONTHS">
                                        {__('Months')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <InputError message={errors.unit_quota} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="leave-type-quota">
                                {__('Default Quota')}
                            </Label>
                            <Input
                                id="leave-type-quota"
                                type="number"
                                min={0}
                                inputMode="numeric"
                                value={data.default_quota}
                                onChange={(e) =>
                                    setData('default_quota', e.target.value)
                                }
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                {__('The length granted by the regulation.')}
                            </p>
                            <InputError message={errors.default_quota} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="leave-type-max-quota">
                                {__('Maximum Quota')}
                            </Label>
                            <Input
                                id="leave-type-max-quota"
                                type="number"
                                min={0}
                                inputMode="numeric"
                                value={data.max_quota}
                                onChange={(e) =>
                                    setData('max_quota', e.target.value)
                                }
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                {__('Including carry-over or extension.')}
                            </p>
                            <InputError message={errors.max_quota} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="leave-type-rollover-quota">
                                {__('Rollover Quota')}
                            </Label>
                            <Input
                                id="leave-type-rollover-quota"
                                type="number"
                                min={0}
                                inputMode="numeric"
                                value={data.rollover_quota}
                                onChange={(e) =>
                                    setData('rollover_quota', e.target.value)
                                }
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Unused quota that may be carried over to the next year.',
                                )}
                            </p>
                            <InputError message={errors.rollover_quota} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="leave-type-name">{__('Name')}</Label>
                        <Input
                            id="leave-type-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder={__('e.g. Annual Leave')}
                            maxLength={255}
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="leave-type-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="leave-type-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="flex items-start gap-3 rounded-md border px-3 py-3">
                        <Checkbox
                            id="leave-type-attachment"
                            checked={data.requires_attachment}
                            onCheckedChange={(checked) =>
                                setData('requires_attachment', checked === true)
                            }
                            className="mt-0.5"
                        />
                        <div className="grid gap-1">
                            <Label
                                htmlFor="leave-type-attachment"
                                className="cursor-pointer"
                            >
                                {__('Requires attachment')}
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Requests of this type need a supporting document, e.g. a medical certificate.',
                                )}
                            </p>
                        </div>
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
                                data.code.trim() === '' ||
                                data.name.trim() === '' ||
                                data.default_quota === '' ||
                                data.max_quota === '' ||
                                data.rollover_quota === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Leave Type')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

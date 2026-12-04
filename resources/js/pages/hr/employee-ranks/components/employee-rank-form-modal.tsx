import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import EmployeeRankController from '@/actions/App/Http/Controllers/Hr/EmployeeRankController';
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
import type { EmployeeRankRow } from '@/types/hr';

/**
 * Add or edit an employee rank. A new rank defaults to the next order after the
 * highest one. Mount with a fresh `key` per open.
 */
export function EmployeeRankFormModal({
    open,
    onOpenChange,
    rank,
    nextOrder,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    rank: EmployeeRankRow | null;
    nextOrder: number;
}) {
    const isEdit = rank !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        code: rank?.code ?? '',
        name: rank?.name ?? '',
        order: String(rank?.order ?? nextOrder),
        description: rank?.description ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (rank) {
            put(EmployeeRankController.update.url(rank.id), options);
        } else {
            post(EmployeeRankController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Employee Rank')
                                : __('Add Employee Rank')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Civil service ranks and grades (e.g. III/a Penata Muda), ordered from lowest to highest.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="employee-rank-code">
                                {__('Code')}
                            </Label>
                            <Input
                                id="employee-rank-code"
                                value={data.code}
                                onChange={(e) =>
                                    setData('code', e.target.value)
                                }
                                placeholder={__('e.g. III/a')}
                                className="font-mono"
                                maxLength={50}
                                autoFocus
                                required
                            />
                            <InputError message={errors.code} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="employee-rank-order">
                                {__('Order')}
                            </Label>
                            <Input
                                id="employee-rank-order"
                                type="number"
                                min={0}
                                inputMode="numeric"
                                value={data.order}
                                onChange={(e) =>
                                    setData('order', e.target.value)
                                }
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                {__('Lower numbers come first.')}
                            </p>
                            <InputError message={errors.order} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="employee-rank-name">{__('Name')}</Label>
                        <Input
                            id="employee-rank-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder={__('e.g. Penata Muda')}
                            maxLength={255}
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="employee-rank-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="employee-rank-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder={__('Optional notes about this rank')}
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
                                data.code.trim() === '' ||
                                data.name.trim() === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Employee Rank')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

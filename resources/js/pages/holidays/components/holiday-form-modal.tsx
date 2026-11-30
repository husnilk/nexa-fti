import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import HolidayController from '@/actions/App/Http/Controllers/Hr/HolidayController';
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
import { __ } from '@/lib/i18n';
import { dateOf } from '@/pages/employee-attendances/components/attendance-utils';
import type { Holiday } from '@/types/hr';

/**
 * Add or edit a holiday. Mount with a fresh `key` per open.
 */
export function HolidayFormModal({
    open,
    onOpenChange,
    holiday,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    holiday: Holiday | null;
}) {
    const isEdit = holiday !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        date: holiday ? dateOf(holiday.date) : '',
        name: holiday?.name ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (holiday) {
            put(HolidayController.update.url(holiday.id), options);
        } else {
            post(HolidayController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? __('Edit Holiday') : __('Add Holiday')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Register a new public holiday or non-working day.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="holiday-name">
                            {__('Holiday Name')}
                        </Label>
                        <Input
                            id="holiday-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder={__('e.g. Independence Day')}
                            maxLength={255}
                            autoFocus
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="holiday-date">{__('Date')}</Label>
                        <Input
                            id="holiday-date"
                            type="date"
                            value={data.date}
                            onChange={(e) => setData('date', e.target.value)}
                            required
                        />
                        <InputError message={errors.date} />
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
                                data.date === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Holiday')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import EmployeeTypeController from '@/actions/App/Http/Controllers/Acl/EmployeeTypeController';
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
import type { EmployeeTypeRow } from '@/types/hr';

/**
 * Add or edit an employee type. Mount with a fresh `key` per open.
 */
export function EmployeeTypeFormModal({
    open,
    onOpenChange,
    employeeType,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employeeType: EmployeeTypeRow | null;
}) {
    const isEdit = employeeType !== null;
    const { data, setData, post, patch, processing, errors } = useForm({
        name: employeeType?.name ?? '',
        description: employeeType?.description ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (employeeType) {
            patch(EmployeeTypeController.update.url(employeeType.id), options);
        } else {
            post(EmployeeTypeController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Employee Type')
                                : __('Add Employee Type')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Categories of employees, such as lecturers or administrative staff.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="employee-type-name">{__('Name')}</Label>
                        <Input
                            id="employee-type-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder={__('e.g. Lecturer')}
                            maxLength={255}
                            autoFocus
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="employee-type-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="employee-type-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder={__('Optional notes about this type')}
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
                                : __('Add Employee Type')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

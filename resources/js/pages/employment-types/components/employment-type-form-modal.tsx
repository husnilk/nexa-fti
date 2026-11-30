import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import EmploymentTypeController from '@/actions/App/Http/Controllers/Acl/EmploymentTypeController';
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
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { __ } from '@/lib/i18n';
import type { EmploymentTypeRow } from '@/types/hr';

/**
 * Add or edit an employment type: a pairing of an employee type and a contract.
 * Mount with a fresh `key` per open.
 */
export function EmploymentTypeFormModal({
    open,
    onOpenChange,
    employmentType,
    employeeTypes,
    employmentContracts,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employmentType: EmploymentTypeRow | null;
    employeeTypes: { id: string; name: string }[];
    employmentContracts: { id: number; name: string }[];
}) {
    const isEdit = employmentType !== null;
    const { data, setData, post, patch, processing, errors } = useForm({
        employee_type_id: employmentType?.employee_type_id ?? '',
        employment_contract_id: employmentType
            ? String(employmentType.employment_contract_id)
            : '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (employmentType) {
            patch(
                EmploymentTypeController.update.url(employmentType.id),
                options,
            );
        } else {
            post(EmploymentTypeController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Employment Type')
                                : __('Add Employment Type')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Pick the employee type and contract this employment type combines.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="employment-type-employee-type">
                            {__('Employee Type')}
                        </Label>
                        <Select
                            value={data.employee_type_id}
                            onValueChange={(value) =>
                                setData('employee_type_id', value)
                            }
                        >
                            <SelectTrigger id="employment-type-employee-type">
                                <SelectValue
                                    placeholder={__('Select employee type')}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                {employeeTypes.map((type) => (
                                    <SelectItem key={type.id} value={type.id}>
                                        {type.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <InputError message={errors.employee_type_id} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="employment-type-contract">
                            {__('Employment Contract')}
                        </Label>
                        <Select
                            value={data.employment_contract_id}
                            onValueChange={(value) =>
                                setData('employment_contract_id', value)
                            }
                        >
                            <SelectTrigger id="employment-type-contract">
                                <SelectValue
                                    placeholder={__('Select contract')}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                {employmentContracts.map((contract) => (
                                    <SelectItem
                                        key={contract.id}
                                        value={String(contract.id)}
                                    >
                                        {contract.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <InputError message={errors.employment_contract_id} />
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
                                data.employee_type_id === '' ||
                                data.employment_contract_id === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Employment Type')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

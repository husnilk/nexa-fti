import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import CertificationController from '@/actions/App/Http/Controllers/CertificationController';
import { CertificateFileField } from '@/components/certificate-file-field';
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
import { EmployeeCombobox } from '@/pages/accounts/components/employee-combobox';
import { dateOf } from '@/pages/employee-attendances/components/attendance-utils';
import type { Certification } from '@/types/hr';

export type EmployeeOption = { id: string; name: string; emp_number: string };

/**
 * Add or edit an employee certification and its certificate file. Sent as a
 * multipart form so the file can be uploaded. Mount with a fresh `key` per open.
 */
export function CertificationFormModal({
    open,
    onOpenChange,
    certification,
    employees,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    certification: Certification | null;
    employees: EmployeeOption[];
}) {
    const isEdit = certification !== null;
    const { data, setData, transform, post, processing, errors } = useForm({
        employee_id: certification?.employee_id ?? '',
        name: certification?.name ?? '',
        institution: certification?.institution ?? '',
        certification_number: certification?.certification_number ?? '',
        issue_date: certification ? dateOf(certification.issue_date) : '',
        expiry_date: certification?.expiry_date
            ? dateOf(certification.expiry_date)
            : '',
        certificate_file: null as File | null,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => onOpenChange(false),
        };

        if (certification) {
            // Files can only be sent with POST, so spoof the PUT method.
            transform((form) => ({ ...form, _method: 'put' }));
            post(CertificationController.update.url(certification.id), options);
        } else {
            transform((form) => form);
            post(CertificationController.store.url(), options);
        }
    }

    const isComplete =
        data.employee_id !== '' &&
        data.name.trim() !== '' &&
        data.institution.trim() !== '' &&
        data.issue_date !== '';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Certification')
                                : __('Add Certification')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'A professional certification an employee holds, and when it expires.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="certification-employee">
                            {__('Employee')}
                        </Label>
                        <EmployeeCombobox
                            id="certification-employee"
                            employees={employees}
                            value={data.employee_id}
                            onChange={(id) => setData('employee_id', id)}
                            placeholder={__('Select employee')}
                        />
                        <InputError message={errors.employee_id} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="certification-name">
                            {__('Certification Name')}
                        </Label>
                        <Input
                            id="certification-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            maxLength={255}
                            placeholder={__(
                                'e.g. AWS Certified Solutions Architect',
                            )}
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="certification-institution">
                                {__('Institution')}
                            </Label>
                            <Input
                                id="certification-institution"
                                value={data.institution}
                                onChange={(e) =>
                                    setData('institution', e.target.value)
                                }
                                maxLength={255}
                                required
                            />
                            <InputError message={errors.institution} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="certification-number">
                                {__('Certificate Number')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="certification-number"
                                value={data.certification_number}
                                onChange={(e) =>
                                    setData(
                                        'certification_number',
                                        e.target.value,
                                    )
                                }
                                maxLength={255}
                                className="font-mono"
                            />
                            <InputError message={errors.certification_number} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="certification-issued">
                                {__('Issue Date')}
                            </Label>
                            <Input
                                id="certification-issued"
                                type="date"
                                value={data.issue_date}
                                onChange={(e) =>
                                    setData('issue_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.issue_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="certification-expiry">
                                {__('Expiry Date')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="certification-expiry"
                                type="date"
                                value={data.expiry_date}
                                min={data.issue_date || undefined}
                                onChange={(e) =>
                                    setData('expiry_date', e.target.value)
                                }
                            />
                            <InputError message={errors.expiry_date} />
                        </div>
                    </div>

                    <CertificateFileField
                        id="certification-file"
                        file={data.certificate_file}
                        currentUrl={certification?.certificate_url ?? null}
                        onChange={(file) => setData('certificate_file', file)}
                        error={errors.certificate_file}
                    />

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
                            disabled={processing || !isComplete}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Certification')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

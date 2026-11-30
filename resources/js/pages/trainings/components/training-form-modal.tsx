import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import TrainingController from '@/actions/App/Http/Controllers/Hr/TrainingController';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { dateOf } from '@/pages/employee-attendances/components/attendance-utils';
import type { Training } from '@/types/hr';
import { EmployeeMultiSelect } from './employee-multi-select';

export type EmployeeOption = { id: string; name: string; emp_number: string };

/**
 * Add or edit a training with its participants and certificate. Sent as a
 * multipart form so the certificate can be uploaded. Mount with a fresh `key`
 * per open.
 */
export function TrainingFormModal({
    open,
    onOpenChange,
    training,
    employees,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    training: Training | null;
    employees: EmployeeOption[];
}) {
    const isEdit = training !== null;
    const { data, setData, transform, post, processing, errors } = useForm({
        title: training?.title ?? '',
        description: training?.description ?? '',
        provider: training?.provider ?? '',
        location: training?.location ?? '',
        start_date: training ? dateOf(training.start_date) : '',
        end_date: training ? dateOf(training.end_date) : '',
        hours: training?.hours ? String(training.hours) : '',
        certificate_file: null as File | null,
        employee_ids: training?.employees?.map((employee) => employee.id) ?? [],
    });

    const fieldErrors = errors as Record<string, string | undefined>;

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => onOpenChange(false),
        };

        if (training) {
            // Files can only be sent with POST, so spoof the PATCH method.
            transform((form) => ({ ...form, _method: 'patch' }));
            post(TrainingController.update.url(training.id), options);
        } else {
            transform((form) => form);
            post(TrainingController.store.url(), options);
        }
    }

    const isComplete =
        data.title.trim() !== '' &&
        data.provider.trim() !== '' &&
        data.start_date !== '' &&
        data.end_date !== '';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? __('Edit Training') : __('Add Training')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'A training course, who provided it and the employees who took part.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="training-title">{__('Title')}</Label>
                        <Input
                            id="training-title"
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
                            <Label htmlFor="training-provider">
                                {__('Provider')}
                            </Label>
                            <Input
                                id="training-provider"
                                value={data.provider}
                                onChange={(e) =>
                                    setData('provider', e.target.value)
                                }
                                maxLength={255}
                                required
                            />
                            <InputError message={errors.provider} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="training-location">
                                {__('Location')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="training-location"
                                value={data.location}
                                onChange={(e) =>
                                    setData('location', e.target.value)
                                }
                                maxLength={255}
                                placeholder={__('e.g. Online')}
                            />
                            <InputError message={errors.location} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="training-start">
                                {__('Start Date')}
                            </Label>
                            <Input
                                id="training-start"
                                type="date"
                                value={data.start_date}
                                onChange={(e) =>
                                    setData('start_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.start_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="training-end">
                                {__('End Date')}
                            </Label>
                            <Input
                                id="training-end"
                                type="date"
                                value={data.end_date}
                                min={data.start_date || undefined}
                                onChange={(e) =>
                                    setData('end_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.end_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="training-hours">
                                {__('Hours')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="training-hours"
                                type="number"
                                min={1}
                                inputMode="numeric"
                                value={data.hours}
                                onChange={(e) =>
                                    setData('hours', e.target.value)
                                }
                            />
                            <InputError message={errors.hours} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="training-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="training-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="training-participants">
                            {__('Participants')}
                        </Label>
                        <EmployeeMultiSelect
                            id="training-participants"
                            employees={employees}
                            value={data.employee_ids}
                            onChange={(ids) => setData('employee_ids', ids)}
                        />
                        <InputError
                            message={
                                errors.employee_ids ??
                                Object.entries(fieldErrors).find(([key]) =>
                                    key.startsWith('employee_ids.'),
                                )?.[1]
                            }
                        />
                    </div>

                    <CertificateFileField
                        id="training-certificate"
                        file={data.certificate_file}
                        currentUrl={training?.certificate_url ?? null}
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
                            {isEdit ? __('Save Changes') : __('Add Training')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

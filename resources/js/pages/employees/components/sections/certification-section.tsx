import { useForm } from '@inertiajs/react';
import { BadgeCheck } from 'lucide-react';
import EmployeeCertificationController from '@/actions/App/Http/Controllers/Hr/EmployeeCertificationController';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { __ } from '@/lib/i18n';
import {
    formatDate,
    toDateInput,
} from '@/pages/employees/components/employee-utils';
import {
    ConfirmDeleteDialog,
    FormField,
    RecordActions,
    RecordFormDialog,
    RecordItem,
    RecordSection,
} from '@/pages/employees/components/record-ui';
import { useRecordManager } from '@/pages/employees/components/use-record-manager';
import type { EmployeeCertification } from '@/types/hr';

type Props = {
    employeeId: string;
    records: EmployeeCertification[];
    canManage: boolean;
};

function isExpired(certification: EmployeeCertification): boolean {
    return (
        !!certification.expiry_date &&
        new Date(certification.expiry_date) < new Date()
    );
}

export function CertificationSection({
    employeeId,
    records,
    canManage,
}: Props) {
    const form = useForm({
        employee_id: employeeId,
        name: '',
        institution: '',
        certification_number: '',
        issue_date: '',
        expiry_date: '',
        certificate_file: null as File | null,
    });

    const manager = useRecordManager({
        form,
        storeUrl: EmployeeCertificationController.store.url(),
        updateUrl: (id) => EmployeeCertificationController.update.url(id),
        destroyUrl: (id) => EmployeeCertificationController.destroy.url(id),
        toFormData: (record: EmployeeCertification) => ({
            employee_id: employeeId,
            name: record.name,
            institution: record.institution,
            certification_number: record.certification_number ?? '',
            issue_date: toDateInput(record.issue_date),
            expiry_date: toDateInput(record.expiry_date),
            certificate_file: null,
        }),
    });

    return (
        <>
            <RecordSection
                title={__('Certifications')}
                description={__('Professional certificates and licences.')}
                icon={BadgeCheck}
                addLabel={__('Add Certification')}
                onAdd={canManage ? manager.openCreate : undefined}
                isEmpty={records.length === 0}
                emptyMessage={__('No certifications found.')}
            >
                {records.map((record) => (
                    <RecordItem
                        key={record.id}
                        title={record.name}
                        badge={
                            isExpired(record) && (
                                <Badge
                                    variant="outline"
                                    className="border-destructive/40 text-destructive"
                                >
                                    {__('Expired')}
                                </Badge>
                            )
                        }
                        subtitle={record.institution}
                        meta={[
                            ...(record.certification_number
                                ? [
                                      {
                                          label: __('Number'),
                                          value: record.certification_number,
                                      },
                                  ]
                                : []),
                            {
                                label: __('Issue Date'),
                                value: formatDate(record.issue_date),
                            },
                            {
                                label: __('Expiry Date'),
                                value: record.expiry_date
                                    ? formatDate(record.expiry_date)
                                    : __('No Expiry'),
                            },
                        ]}
                        actions={
                            <RecordActions
                                file={record.certificate_file}
                                canManage={canManage}
                                onEdit={() => manager.openEdit(record)}
                                onDelete={() => manager.requestDelete(record)}
                            />
                        }
                    />
                ))}
            </RecordSection>

            <RecordFormDialog
                open={manager.isFormOpen}
                onClose={manager.closeForm}
                title={
                    manager.isEditing
                        ? __('Edit Certification')
                        : __('Add Certification')
                }
                processing={form.processing}
                onSubmit={manager.submit}
            >
                <FormField
                    id="certification_name"
                    label={__('Certification Name')}
                    error={form.errors.name}
                >
                    <Input
                        id="certification_name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                    />
                </FormField>
                <FormField
                    id="certification_institution"
                    label={__('Issuing Organization / Institution')}
                    error={form.errors.institution}
                >
                    <Input
                        id="certification_institution"
                        value={form.data.institution}
                        onChange={(e) =>
                            form.setData('institution', e.target.value)
                        }
                    />
                </FormField>
                <FormField
                    id="certification_number"
                    label={__('Certification Number')}
                    error={form.errors.certification_number}
                    optional
                >
                    <Input
                        id="certification_number"
                        value={form.data.certification_number}
                        onChange={(e) =>
                            form.setData('certification_number', e.target.value)
                        }
                    />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="certification_issue_date"
                        label={__('Issue Date')}
                        error={form.errors.issue_date}
                    >
                        <Input
                            id="certification_issue_date"
                            type="date"
                            value={form.data.issue_date}
                            onChange={(e) =>
                                form.setData('issue_date', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="certification_expiry_date"
                        label={__('Expiry Date')}
                        error={form.errors.expiry_date}
                        optional
                    >
                        <Input
                            id="certification_expiry_date"
                            type="date"
                            value={form.data.expiry_date}
                            onChange={(e) =>
                                form.setData('expiry_date', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="certification_file"
                    label={__('Certificate Document (PDF/JPG/PNG)')}
                    error={form.errors.certificate_file}
                    optional
                >
                    <Input
                        id="certification_file"
                        type="file"
                        onChange={(e) =>
                            form.setData(
                                'certificate_file',
                                e.target.files?.[0] ?? null,
                            )
                        }
                    />
                </FormField>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Remove Certification')}
                description={__(
                    'Are you sure you want to remove this certification record?',
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

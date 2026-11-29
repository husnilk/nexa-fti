import { useForm } from '@inertiajs/react';
import { GraduationCap } from 'lucide-react';
import EmployeeEducationHistoryController from '@/actions/App/Http/Controllers/Hr/EmployeeEducationHistoryController';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { __ } from '@/lib/i18n';
import {
    ConfirmDeleteDialog,
    FormField,
    RecordActions,
    RecordFormDialog,
    RecordItem,
    RecordSection,
} from '@/pages/employees/components/record-ui';
import { useRecordManager } from '@/pages/employees/components/use-record-manager';
import type { EmployeeEducationHistory } from '@/types/hr';

const degrees = ['S3', 'S2', 'S1', 'D4', 'D3', 'D1', 'SLTA', 'SMP', 'SD', 'TK'];

type Props = {
    employeeId: string;
    records: EmployeeEducationHistory[];
    canManage: boolean;
};

export function EducationSection({ employeeId, records, canManage }: Props) {
    const form = useForm({
        employee_id: employeeId,
        degree: '',
        institution: '',
        major: '',
        start_year: '',
        end_year: '',
        gpa: '',
        certificate_file: null as File | null,
    });

    const manager = useRecordManager({
        form,
        storeUrl: EmployeeEducationHistoryController.store.url(),
        updateUrl: (id) => EmployeeEducationHistoryController.update.url(id),
        destroyUrl: (id) => EmployeeEducationHistoryController.destroy.url(id),
        toFormData: (record: EmployeeEducationHistory) => ({
            employee_id: employeeId,
            degree: record.degree,
            institution: record.institution,
            major: record.major ?? '',
            start_year: String(record.start_year ?? ''),
            end_year: String(record.end_year ?? ''),
            gpa: record.gpa != null ? String(record.gpa) : '',
            certificate_file: null,
        }),
    });

    return (
        <>
            <RecordSection
                title={__('Education Background')}
                description={__('Formal education and degrees earned.')}
                icon={GraduationCap}
                addLabel={__('Add Degree')}
                onAdd={canManage ? manager.openCreate : undefined}
                isEmpty={records.length === 0}
                emptyMessage={__('No education records found.')}
            >
                {records.map((record) => (
                    <RecordItem
                        key={record.id}
                        title={record.institution}
                        badge={
                            <Badge variant="outline" className="font-mono">
                                {record.degree}
                            </Badge>
                        }
                        subtitle={record.major || undefined}
                        meta={[
                            {
                                label: __('Period'),
                                value: `${record.start_year} – ${record.end_year}`,
                            },
                            ...(record.gpa
                                ? [
                                      {
                                          label: __('GPA'),
                                          value: String(record.gpa),
                                      },
                                  ]
                                : []),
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
                title={manager.isEditing ? __('Edit Degree') : __('Add Degree')}
                processing={form.processing}
                onSubmit={manager.submit}
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="education_degree"
                        label={__('Degree')}
                        error={form.errors.degree}
                    >
                        <Select
                            value={form.data.degree}
                            onValueChange={(value) =>
                                form.setData('degree', value)
                            }
                        >
                            <SelectTrigger id="education_degree">
                                <SelectValue placeholder={__('Degree')} />
                            </SelectTrigger>
                            <SelectContent>
                                {degrees.map((degree) => (
                                    <SelectItem key={degree} value={degree}>
                                        {degree}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </FormField>
                    <FormField
                        id="education_major"
                        label={__('Major')}
                        error={form.errors.major}
                        optional
                    >
                        <Input
                            id="education_major"
                            value={form.data.major}
                            onChange={(e) =>
                                form.setData('major', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="education_institution"
                    label={__('Institution')}
                    error={form.errors.institution}
                >
                    <Input
                        id="education_institution"
                        value={form.data.institution}
                        onChange={(e) =>
                            form.setData('institution', e.target.value)
                        }
                    />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-3">
                    <FormField
                        id="education_start_year"
                        label={__('Start Year')}
                        error={form.errors.start_year}
                    >
                        <Input
                            id="education_start_year"
                            type="number"
                            value={form.data.start_year}
                            onChange={(e) =>
                                form.setData('start_year', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="education_end_year"
                        label={__('End Year')}
                        error={form.errors.end_year}
                    >
                        <Input
                            id="education_end_year"
                            type="number"
                            value={form.data.end_year}
                            onChange={(e) =>
                                form.setData('end_year', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="education_gpa"
                        label={__('GPA')}
                        error={form.errors.gpa}
                        optional
                    >
                        <Input
                            id="education_gpa"
                            type="number"
                            step="0.01"
                            value={form.data.gpa}
                            onChange={(e) =>
                                form.setData('gpa', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="education_certificate_file"
                    label={__('Certificate (PDF/JPG/PNG)')}
                    error={form.errors.certificate_file}
                    optional
                >
                    <Input
                        id="education_certificate_file"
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
                title={__('Remove Education Record')}
                description={__(
                    'Are you sure you want to remove this degree record?',
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

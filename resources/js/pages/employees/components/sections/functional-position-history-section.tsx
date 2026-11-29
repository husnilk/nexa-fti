import { useForm } from '@inertiajs/react';
import { Award } from 'lucide-react';
import EmployeeFunctionalHistoryController from '@/actions/App/Http/Controllers/Hr/EmployeeFunctionalHistoryController';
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
import type {
    FunctionalPositionHistory,
    FunctionalPositionOption,
} from '@/types/hr';

type Props = {
    employeeId: string;
    records: FunctionalPositionHistory[];
    functionalPositions: FunctionalPositionOption[];
    canManage: boolean;
};

export function FunctionalPositionHistorySection({
    employeeId,
    records,
    functionalPositions,
    canManage,
}: Props) {
    const form = useForm({
        employee_id: employeeId,
        functional_position_id: '',
        start_date: '',
        decree_number: '',
        decree_date: '',
        decree_signer: '',
        certificate_file: null as File | null,
    });

    const manager = useRecordManager({
        form,
        storeUrl: EmployeeFunctionalHistoryController.store.url(),
        updateUrl: (id) => EmployeeFunctionalHistoryController.update.url(id),
        destroyUrl: (id) => EmployeeFunctionalHistoryController.destroy.url(id),
        toFormData: (record: FunctionalPositionHistory) => ({
            employee_id: employeeId,
            functional_position_id: record.functional_position_id,
            start_date: toDateInput(record.start_date),
            decree_number: record.decree_number,
            decree_date: toDateInput(record.decree_date),
            decree_signer: record.decree_signer ?? '',
            certificate_file: null,
        }),
    });

    return (
        <>
            <RecordSection
                title={__('Functional Position History')}
                description={__(
                    'Academic functional positions (jabatan fungsional).',
                )}
                icon={Award}
                addLabel={__('Add Record')}
                onAdd={canManage ? manager.openCreate : undefined}
                isEmpty={records.length === 0}
                emptyMessage={__('No functional position history recorded.')}
            >
                {records.map((record) => (
                    <RecordItem
                        key={record.id}
                        title={record.functional_position?.name ?? '—'}
                        subtitle={__('Effective from :date', {
                            date: formatDate(record.start_date),
                        })}
                        meta={[
                            {
                                label: __('Decree No.'),
                                value: record.decree_number,
                            },
                            {
                                label: __('Decree Date'),
                                value: formatDate(record.decree_date),
                            },
                            ...(record.decree_signer
                                ? [
                                      {
                                          label: __('Decree Signer'),
                                          value: record.decree_signer,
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
                title={
                    manager.isEditing
                        ? __('Edit Functional History')
                        : __('Add Functional History')
                }
                processing={form.processing}
                onSubmit={manager.submit}
            >
                <FormField
                    id="functional_position_id"
                    label={__('Functional Position')}
                    error={form.errors.functional_position_id}
                >
                    <Select
                        value={form.data.functional_position_id}
                        onValueChange={(value) =>
                            form.setData('functional_position_id', value)
                        }
                    >
                        <SelectTrigger id="functional_position_id">
                            <SelectValue
                                placeholder={__('Select functional position')}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            {functionalPositions.map((position) => (
                                <SelectItem
                                    key={position.id}
                                    value={position.id}
                                >
                                    {position.name}
                                    {position.level !== undefined &&
                                        ` (${__('Lvl :level', { level: position.level })})`}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="functional_start_date"
                        label={__('Start Date')}
                        error={form.errors.start_date}
                    >
                        <Input
                            id="functional_start_date"
                            type="date"
                            value={form.data.start_date}
                            onChange={(e) =>
                                form.setData('start_date', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="functional_decree_number"
                        label={__('Decree (SK) Number')}
                        error={form.errors.decree_number}
                    >
                        <Input
                            id="functional_decree_number"
                            value={form.data.decree_number}
                            onChange={(e) =>
                                form.setData('decree_number', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="functional_decree_date"
                        label={__('Decree (SK) Date')}
                        error={form.errors.decree_date}
                    >
                        <Input
                            id="functional_decree_date"
                            type="date"
                            value={form.data.decree_date}
                            onChange={(e) =>
                                form.setData('decree_date', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="functional_decree_signer"
                        label={__('Decree Signer')}
                        error={form.errors.decree_signer}
                    >
                        <Input
                            id="functional_decree_signer"
                            value={form.data.decree_signer}
                            onChange={(e) =>
                                form.setData('decree_signer', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="functional_certificate_file"
                    label={__('Certificate/SK File')}
                    error={form.errors.certificate_file}
                    optional
                >
                    <Input
                        id="functional_certificate_file"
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
                title={__('Remove Functional Record')}
                description={__(
                    'Are you sure you want to remove this functional record?',
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

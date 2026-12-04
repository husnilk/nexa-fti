import { useForm } from '@inertiajs/react';
import { Tags } from 'lucide-react';
import NomenclatureClassificationHistoryController from '@/actions/App/Http/Controllers/Hr/NomenclatureClassificationHistoryController';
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
    formatDate,
    formatDateRange,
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
    NamedRecord,
    NomenclatureClassificationHistory,
} from '@/types/hr';

type Props = {
    staffId: string;
    records: NomenclatureClassificationHistory[];
    classifications: NamedRecord[];
    canManage: boolean;
};

export function ClassificationHistorySection({
    staffId,
    records,
    classifications,
    canManage,
}: Props) {
    const form = useForm({
        staff_id: staffId,
        nomenclature_classification_id: '',
        start_date: '',
        end_date: '',
        decree_number: '',
        decree_date: '',
        decree_signer: '',
        decree_file: null as File | null,
    });

    const manager = useRecordManager({
        form,
        storeUrl: NomenclatureClassificationHistoryController.store.url(),
        updateUrl: (id) =>
            NomenclatureClassificationHistoryController.update.url(id),
        destroyUrl: (id) =>
            NomenclatureClassificationHistoryController.destroy.url(id),
        toFormData: (record: NomenclatureClassificationHistory) => ({
            staff_id: staffId,
            nomenclature_classification_id:
                record.nomenclature_classification_id,
            start_date: toDateInput(record.start_date),
            end_date: toDateInput(record.end_date),
            decree_number: record.decree_number,
            decree_date: toDateInput(record.decree_date),
            decree_signer: record.decree_signer ?? '',
            decree_file: null,
        }),
    });

    return (
        <>
            <RecordSection
                title={__('Classification History')}
                description={__('Position nomenclature classifications.')}
                icon={Tags}
                addLabel={__('Add Record')}
                onAdd={canManage ? manager.openCreate : undefined}
                isEmpty={records.length === 0}
                emptyMessage={__('No classification history recorded.')}
            >
                {records.map((record) => (
                    <RecordItem
                        key={record.id}
                        title={record.nomenclature_classification?.name ?? '—'}
                        badge={
                            !record.end_date && (
                                <Badge variant="secondary">
                                    {__('Current')}
                                </Badge>
                            )
                        }
                        subtitle={formatDateRange(
                            record.start_date,
                            record.end_date,
                        )}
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
                                file={record.decree_file}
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
                        ? __('Edit Classification History')
                        : __('Add Classification History')
                }
                processing={form.processing}
                onSubmit={manager.submit}
            >
                <FormField
                    id="nomenclature_classification_id"
                    label={__('Classification')}
                    error={form.errors.nomenclature_classification_id}
                >
                    <Select
                        value={form.data.nomenclature_classification_id}
                        onValueChange={(value) =>
                            form.setData(
                                'nomenclature_classification_id',
                                value,
                            )
                        }
                    >
                        <SelectTrigger id="nomenclature_classification_id">
                            <SelectValue
                                placeholder={__('Select classification')}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            {classifications.map((classification) => (
                                <SelectItem
                                    key={classification.id}
                                    value={classification.id}
                                >
                                    {classification.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="classification_start_date"
                        label={__('Start Date')}
                        error={form.errors.start_date}
                    >
                        <Input
                            id="classification_start_date"
                            type="date"
                            value={form.data.start_date}
                            onChange={(e) =>
                                form.setData('start_date', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="classification_end_date"
                        label={__('End Date')}
                        error={form.errors.end_date}
                        optional
                    >
                        <Input
                            id="classification_end_date"
                            type="date"
                            value={form.data.end_date}
                            onChange={(e) =>
                                form.setData('end_date', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="classification_decree_number"
                    label={__('Decree Number')}
                    error={form.errors.decree_number}
                >
                    <Input
                        id="classification_decree_number"
                        value={form.data.decree_number}
                        onChange={(e) =>
                            form.setData('decree_number', e.target.value)
                        }
                    />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="classification_decree_date"
                        label={__('Decree Date')}
                        error={form.errors.decree_date}
                    >
                        <Input
                            id="classification_decree_date"
                            type="date"
                            value={form.data.decree_date}
                            onChange={(e) =>
                                form.setData('decree_date', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="classification_decree_signer"
                        label={__('Decree Signer')}
                        error={form.errors.decree_signer}
                    >
                        <Input
                            id="classification_decree_signer"
                            value={form.data.decree_signer}
                            onChange={(e) =>
                                form.setData('decree_signer', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="classification_decree_file"
                    label={__('Decree File')}
                    error={form.errors.decree_file}
                    optional
                >
                    <Input
                        id="classification_decree_file"
                        type="file"
                        onChange={(e) =>
                            form.setData(
                                'decree_file',
                                e.target.files?.[0] ?? null,
                            )
                        }
                    />
                </FormField>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Remove Classification Record')}
                description={__(
                    'Are you sure you want to remove this classification record?',
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

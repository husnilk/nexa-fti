import { useForm } from '@inertiajs/react';
import { Briefcase } from 'lucide-react';
import EmployeePositionHistoryController from '@/actions/App/Http/Controllers/Hr/EmployeePositionHistoryController';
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
import type { EmployeePositionHistory, NamedRecord } from '@/types/hr';

type Props = {
    employeeId: string;
    records: EmployeePositionHistory[];
    positions: NamedRecord[];
    canManage: boolean;
};

export function PositionHistorySection({
    employeeId,
    records,
    positions,
    canManage,
}: Props) {
    const form = useForm({
        employee_id: employeeId,
        position_id: '',
        start_date: '',
        end_date: '',
        decree_number: '',
        decree_date: '',
        document: null as File | null,
    });

    const manager = useRecordManager({
        form,
        storeUrl: EmployeePositionHistoryController.store.url(),
        updateUrl: (id) => EmployeePositionHistoryController.update.url(id),
        destroyUrl: (id) => EmployeePositionHistoryController.destroy.url(id),
        toFormData: (record: EmployeePositionHistory) => ({
            employee_id: employeeId,
            position_id: record.position_id,
            start_date: toDateInput(record.start_date),
            end_date: toDateInput(record.end_date),
            decree_number: record.decree_number,
            decree_date: toDateInput(record.decree_date),
            document: null,
        }),
    });

    return (
        <>
            <RecordSection
                title={__('Structural Career History')}
                description={__('Structural positions held over time.')}
                icon={Briefcase}
                addLabel={__('Add Record')}
                onAdd={canManage ? manager.openCreate : undefined}
                isEmpty={records.length === 0}
                emptyMessage={__('No position history recorded.')}
            >
                {records.map((record) => (
                    <RecordItem
                        key={record.id}
                        title={record.position?.name ?? __('Unknown Position')}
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
                        ]}
                        actions={
                            <RecordActions
                                file={record.document}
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
                        ? __('Edit Career Record')
                        : __('Add Career Record')
                }
                processing={form.processing}
                onSubmit={manager.submit}
            >
                <FormField
                    id="position_id"
                    label={__('Position')}
                    error={form.errors.position_id}
                >
                    <Select
                        value={form.data.position_id}
                        onValueChange={(value) =>
                            form.setData('position_id', value)
                        }
                    >
                        <SelectTrigger id="position_id">
                            <SelectValue placeholder={__('Select position')} />
                        </SelectTrigger>
                        <SelectContent>
                            {positions.map((position) => (
                                <SelectItem
                                    key={position.id}
                                    value={position.id}
                                >
                                    {position.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="position_start_date"
                        label={__('Start Date')}
                        error={form.errors.start_date}
                    >
                        <Input
                            id="position_start_date"
                            type="date"
                            value={form.data.start_date}
                            onChange={(e) =>
                                form.setData('start_date', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="position_end_date"
                        label={__('End Date')}
                        error={form.errors.end_date}
                        optional
                    >
                        <Input
                            id="position_end_date"
                            type="date"
                            value={form.data.end_date}
                            onChange={(e) =>
                                form.setData('end_date', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="position_decree_number"
                        label={__('Decree (SK) Number')}
                        error={form.errors.decree_number}
                    >
                        <Input
                            id="position_decree_number"
                            value={form.data.decree_number}
                            onChange={(e) =>
                                form.setData('decree_number', e.target.value)
                            }
                            placeholder={__('e.g. 123/SK/2026')}
                        />
                    </FormField>
                    <FormField
                        id="position_decree_date"
                        label={__('Decree (SK) Date')}
                        error={form.errors.decree_date}
                    >
                        <Input
                            id="position_decree_date"
                            type="date"
                            value={form.data.decree_date}
                            onChange={(e) =>
                                form.setData('decree_date', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="position_document"
                    label={__('Document (PDF/JPG/PNG)')}
                    error={form.errors.document}
                    optional
                >
                    <Input
                        id="position_document"
                        type="file"
                        onChange={(e) =>
                            form.setData(
                                'document',
                                e.target.files?.[0] ?? null,
                            )
                        }
                    />
                </FormField>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Remove Structural Record')}
                description={__(
                    'Are you sure you want to remove this position record?',
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

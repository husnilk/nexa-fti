import { useForm } from '@inertiajs/react';
import { Medal } from 'lucide-react';
import EmployeeRankHistoryController from '@/actions/App/Http/Controllers/Hr/EmployeeRankHistoryController';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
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
import type { EmployeeRank, EmployeeRankHistory } from '@/types/hr';

type Props = {
    employeeId: string;
    records: EmployeeRankHistory[];
    ranks: EmployeeRank[];
    canManage: boolean;
};

export function RankHistorySection({
    employeeId,
    records,
    ranks,
    canManage,
}: Props) {
    const form = useForm({
        employee_id: employeeId,
        employee_rank_id: '',
        start_date: '',
        end_date: '',
        effective_date: '',
        decree_number: '',
        decree_date: '',
        decree_file: null as File | null,
        remarks: '',
    });

    const manager = useRecordManager({
        form,
        storeUrl: EmployeeRankHistoryController.store.url(),
        updateUrl: (id) => EmployeeRankHistoryController.update.url(id),
        destroyUrl: (id) => EmployeeRankHistoryController.destroy.url(id),
        toFormData: (record: EmployeeRankHistory) => ({
            employee_id: employeeId,
            employee_rank_id: record.employee_rank_id,
            start_date: toDateInput(record.start_date),
            end_date: toDateInput(record.end_date),
            effective_date: toDateInput(record.effective_date),
            decree_number: record.decree_number,
            decree_date: toDateInput(record.decree_date),
            decree_file: null,
            remarks: record.remarks ?? '',
        }),
    });

    return (
        <>
            <RecordSection
                title={__('Rank History')}
                description={__(
                    'Civil service rank (pangkat/golongan) records.',
                )}
                icon={Medal}
                addLabel={__('Add Record')}
                onAdd={canManage ? manager.openCreate : undefined}
                isEmpty={records.length === 0}
                emptyMessage={__('No rank history recorded.')}
            >
                {records.map((record) => (
                    <RecordItem
                        key={record.id}
                        title={
                            record.rank
                                ? `${record.rank.name} (${record.rank.code})`
                                : '—'
                        }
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
                                label: __('Effective Date'),
                                value: formatDate(record.effective_date),
                            },
                            {
                                label: __('Decree No.'),
                                value: record.decree_number,
                            },
                            {
                                label: __('Decree Date'),
                                value: formatDate(record.decree_date),
                            },
                        ]}
                        note={record.remarks}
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
                        ? __('Edit Rank Record')
                        : __('Add Rank Record')
                }
                processing={form.processing}
                onSubmit={manager.submit}
            >
                <FormField
                    id="employee_rank_id"
                    label={__('Rank')}
                    error={form.errors.employee_rank_id}
                >
                    <Select
                        value={form.data.employee_rank_id}
                        onValueChange={(value) =>
                            form.setData('employee_rank_id', value)
                        }
                    >
                        <SelectTrigger id="employee_rank_id">
                            <SelectValue placeholder={__('Select rank')} />
                        </SelectTrigger>
                        <SelectContent>
                            {ranks.map((rank) => (
                                <SelectItem key={rank.id} value={rank.id}>
                                    {rank.name} ({rank.code})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
                <div className="grid gap-4 sm:grid-cols-3">
                    <FormField
                        id="rank_start_date"
                        label={__('Start Date')}
                        error={form.errors.start_date}
                    >
                        <Input
                            id="rank_start_date"
                            type="date"
                            value={form.data.start_date}
                            onChange={(e) =>
                                form.setData('start_date', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="rank_end_date"
                        label={__('End Date')}
                        error={form.errors.end_date}
                        optional
                    >
                        <Input
                            id="rank_end_date"
                            type="date"
                            value={form.data.end_date}
                            onChange={(e) =>
                                form.setData('end_date', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="rank_effective_date"
                        label={__('Effective Date')}
                        error={form.errors.effective_date}
                    >
                        <Input
                            id="rank_effective_date"
                            type="date"
                            value={form.data.effective_date}
                            onChange={(e) =>
                                form.setData('effective_date', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="rank_decree_number"
                        label={__('Decree Number')}
                        error={form.errors.decree_number}
                    >
                        <Input
                            id="rank_decree_number"
                            value={form.data.decree_number}
                            onChange={(e) =>
                                form.setData('decree_number', e.target.value)
                            }
                            placeholder={__('e.g. 89/SK/2026')}
                        />
                    </FormField>
                    <FormField
                        id="rank_decree_date"
                        label={__('Decree Date')}
                        error={form.errors.decree_date}
                    >
                        <Input
                            id="rank_decree_date"
                            type="date"
                            value={form.data.decree_date}
                            onChange={(e) =>
                                form.setData('decree_date', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="rank_decree_file"
                    label={__('Decree File (PDF/JPG/PNG)')}
                    error={form.errors.decree_file}
                    optional
                >
                    <Input
                        id="rank_decree_file"
                        type="file"
                        onChange={(e) =>
                            form.setData(
                                'decree_file',
                                e.target.files?.[0] ?? null,
                            )
                        }
                    />
                </FormField>
                <FormField
                    id="rank_remarks"
                    label={__('Remarks')}
                    error={form.errors.remarks}
                    optional
                >
                    <Textarea
                        id="rank_remarks"
                        value={form.data.remarks}
                        onChange={(e) =>
                            form.setData('remarks', e.target.value)
                        }
                        placeholder={__('Additional remarks...')}
                    />
                </FormField>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Remove Rank Record')}
                description={__(
                    'Are you sure you want to remove this rank history record?',
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

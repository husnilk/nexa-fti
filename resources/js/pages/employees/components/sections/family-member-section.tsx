import { useForm } from '@inertiajs/react';
import { Users } from 'lucide-react';
import EmployeeFamilyMemberController from '@/actions/App/Http/Controllers/Hr/EmployeeFamilyMemberController';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
    genderLabels,
    relationshipLabels,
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
import type { EmployeeFamilyMember } from '@/types/hr';

type Props = {
    employeeId: string;
    records: EmployeeFamilyMember[];
    canManage: boolean;
};

export function FamilyMemberSection({ employeeId, records, canManage }: Props) {
    const form = useForm({
        employee_id: employeeId,
        name: '',
        relationship: 'spouse',
        gender: 'male',
        birth_place: '',
        birth_date: '',
        id_card_number: '',
        occupation: '',
        phone: '',
        is_dependent: false,
        notes: '',
    });

    const manager = useRecordManager({
        form,
        multipart: false,
        storeUrl: EmployeeFamilyMemberController.store.url(),
        updateUrl: (id) => EmployeeFamilyMemberController.update.url(id),
        destroyUrl: (id) => EmployeeFamilyMemberController.destroy.url(id),
        toFormData: (record: EmployeeFamilyMember) => ({
            employee_id: employeeId,
            name: record.name,
            relationship: record.relationship,
            gender: record.gender,
            birth_place: record.birth_place ?? '',
            birth_date: toDateInput(record.birth_date),
            id_card_number: record.id_card_number ?? '',
            occupation: record.occupation ?? '',
            phone: record.phone ?? '',
            is_dependent: !!record.is_dependent,
            notes: record.notes ?? '',
        }),
    });

    return (
        <>
            <RecordSection
                title={__('Family Members')}
                description={__('Spouse, children and other dependents.')}
                icon={Users}
                addLabel={__('Add Member')}
                onAdd={canManage ? manager.openCreate : undefined}
                isEmpty={records.length === 0}
                emptyMessage={__('No family members recorded.')}
            >
                {records.map((record) => (
                    <RecordItem
                        key={record.id}
                        title={record.name}
                        badge={
                            record.is_dependent && (
                                <Badge variant="secondary">
                                    {__('Dependent')}
                                </Badge>
                            )
                        }
                        subtitle={[
                            relationshipLabels[record.relationship] ??
                                record.relationship,
                            genderLabels[record.gender] ?? record.gender,
                        ].join(' · ')}
                        meta={[
                            ...(record.birth_date
                                ? [
                                      {
                                          label: __('Birth Date'),
                                          value: formatDate(record.birth_date),
                                      },
                                  ]
                                : []),
                            ...(record.occupation
                                ? [
                                      {
                                          label: __('Occupation'),
                                          value: record.occupation,
                                      },
                                  ]
                                : []),
                            ...(record.phone
                                ? [{ label: __('Phone'), value: record.phone }]
                                : []),
                        ]}
                        note={record.notes}
                        actions={
                            <RecordActions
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
                        ? __('Edit Family Member')
                        : __('Add Family Member')
                }
                processing={form.processing}
                onSubmit={manager.submit}
            >
                <FormField
                    id="family_name"
                    label={__('Name')}
                    error={form.errors.name}
                >
                    <Input
                        id="family_name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        placeholder={__('Full Name')}
                        required
                    />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="family_relationship"
                        label={__('Relationship')}
                        error={form.errors.relationship}
                    >
                        <Select
                            value={form.data.relationship}
                            onValueChange={(value) =>
                                form.setData('relationship', value)
                            }
                        >
                            <SelectTrigger id="family_relationship">
                                <SelectValue placeholder={__('Relationship')} />
                            </SelectTrigger>
                            <SelectContent>
                                {Object.entries(relationshipLabels).map(
                                    ([value, label]) => (
                                        <SelectItem key={value} value={value}>
                                            {label}
                                        </SelectItem>
                                    ),
                                )}
                            </SelectContent>
                        </Select>
                    </FormField>
                    <FormField
                        id="family_gender"
                        label={__('Gender')}
                        error={form.errors.gender}
                    >
                        <Select
                            value={form.data.gender}
                            onValueChange={(value) =>
                                form.setData('gender', value)
                            }
                        >
                            <SelectTrigger id="family_gender">
                                <SelectValue placeholder={__('Gender')} />
                            </SelectTrigger>
                            <SelectContent>
                                {Object.entries(genderLabels).map(
                                    ([value, label]) => (
                                        <SelectItem key={value} value={value}>
                                            {label}
                                        </SelectItem>
                                    ),
                                )}
                            </SelectContent>
                        </Select>
                    </FormField>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="family_birth_place"
                        label={__('Birth Place')}
                        error={form.errors.birth_place}
                        optional
                    >
                        <Input
                            id="family_birth_place"
                            value={form.data.birth_place}
                            onChange={(e) =>
                                form.setData('birth_place', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="family_birth_date"
                        label={__('Birth Date')}
                        error={form.errors.birth_date}
                        optional
                    >
                        <Input
                            id="family_birth_date"
                            type="date"
                            value={form.data.birth_date}
                            onChange={(e) =>
                                form.setData('birth_date', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="family_id_card_number"
                    label={__('ID Card Number (NIK)')}
                    error={form.errors.id_card_number}
                    optional
                >
                    <Input
                        id="family_id_card_number"
                        value={form.data.id_card_number}
                        onChange={(e) =>
                            form.setData('id_card_number', e.target.value)
                        }
                    />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="family_occupation"
                        label={__('Occupation')}
                        error={form.errors.occupation}
                        optional
                    >
                        <Input
                            id="family_occupation"
                            value={form.data.occupation}
                            onChange={(e) =>
                                form.setData('occupation', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="family_phone"
                        label={__('Phone')}
                        error={form.errors.phone}
                        optional
                    >
                        <Input
                            id="family_phone"
                            value={form.data.phone}
                            onChange={(e) =>
                                form.setData('phone', e.target.value)
                            }
                        />
                    </FormField>
                </div>
                <div className="flex items-center gap-2">
                    <Checkbox
                        id="family_is_dependent"
                        checked={form.data.is_dependent}
                        onCheckedChange={(checked) =>
                            form.setData('is_dependent', checked === true)
                        }
                    />
                    <Label
                        htmlFor="family_is_dependent"
                        className="cursor-pointer font-normal"
                    >
                        {__('Is Dependent')}
                    </Label>
                </div>
                <FormField
                    id="family_notes"
                    label={__('Notes')}
                    error={form.errors.notes}
                    optional
                >
                    <Textarea
                        id="family_notes"
                        value={form.data.notes}
                        onChange={(e) => form.setData('notes', e.target.value)}
                        placeholder={__('Additional details...')}
                    />
                </FormField>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Remove Family Member')}
                description={__(
                    'Are you sure you want to remove this family member?',
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

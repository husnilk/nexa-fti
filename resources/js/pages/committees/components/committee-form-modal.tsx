import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import CommitteeController from '@/actions/App/Http/Controllers/CommitteeController';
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
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import {
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import type {
    Committee,
    CommitteeEmployee,
    CommitteeOrganization,
    CommitteeStatus,
} from '@/types';
import { committeeStatuses, committeeStatusLabels } from './committee-utils';

const NO_ORGANIZATION = 'none';

/** Add or edit a committee. Mount with a fresh `key` per open. */
export function CommitteeFormModal({
    open,
    onOpenChange,
    committee,
    employees,
    organizations,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    committee: Committee | null;
    employees: CommitteeEmployee[];
    organizations: CommitteeOrganization[];
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        code: committee?.code ?? '',
        name: committee?.name ?? '',
        status: (committee?.status ?? 'draft') as CommitteeStatus,
        start_date: committee ? dateOf(committee.start_date) : todayString(),
        end_date: committee ? dateOf(committee.end_date) : '',
        chairman_id: committee?.chairman_id ?? '',
        organization_id: committee?.organization_id ?? '',
        objective: committee?.objective ?? '',
        expected_outcome: committee?.expected_outcome ?? '',
        description: committee?.description ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (committee) {
            patch(CommitteeController.update.url(committee.id), options);
        } else {
            post(CommitteeController.store.url(), options);
        }
    }

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={committee ? __('Edit Committee') : __('Add Committee')}
            description={__(
                'The committee, its term, who chairs it and what it is for.',
            )}
            processing={processing}
            onSubmit={handleSubmit}
            className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
        >
            <div className="grid gap-4 sm:grid-cols-3">
                <FormField
                    id="committee-code"
                    label={__('Code')}
                    error={errors.code}
                >
                    <Input
                        id="committee-code"
                        value={data.code}
                        maxLength={50}
                        onChange={(e) => setData('code', e.target.value)}
                        placeholder="COM-2026-01"
                        required
                    />
                </FormField>
                <FormField
                    id="committee-name"
                    label={__('Committee Name')}
                    error={errors.name}
                    className="sm:col-span-2"
                >
                    <Input
                        id="committee-name"
                        value={data.name}
                        maxLength={255}
                        onChange={(e) => setData('name', e.target.value)}
                        required
                    />
                </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <FormField
                    id="committee-start"
                    label={__('Start Date')}
                    error={errors.start_date}
                >
                    <Input
                        id="committee-start"
                        type="date"
                        value={data.start_date}
                        onChange={(e) => setData('start_date', e.target.value)}
                        required
                    />
                </FormField>
                <FormField
                    id="committee-end"
                    label={__('End Date')}
                    error={errors.end_date}
                >
                    <Input
                        id="committee-end"
                        type="date"
                        value={data.end_date}
                        min={data.start_date || undefined}
                        onChange={(e) => setData('end_date', e.target.value)}
                        required
                    />
                </FormField>
                <FormField
                    id="committee-status"
                    label={__('Status')}
                    error={errors.status}
                >
                    <Select
                        value={data.status}
                        onValueChange={(value) =>
                            setData('status', value as CommitteeStatus)
                        }
                    >
                        <SelectTrigger id="committee-status">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {committeeStatuses.map((status) => (
                                <SelectItem key={status} value={status}>
                                    {__(committeeStatusLabels[status])}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                    id="committee-chairman"
                    label={__('Chairman')}
                    error={errors.chairman_id}
                    optional
                >
                    <PersonCombobox
                        id="committee-chairman"
                        people={employees}
                        value={data.chairman_id}
                        onChange={(value) => setData('chairman_id', value)}
                    />
                </FormField>
                <FormField
                    id="committee-organization"
                    label={__('Sponsoring Unit')}
                    error={errors.organization_id}
                    optional
                >
                    <Select
                        value={data.organization_id || NO_ORGANIZATION}
                        onValueChange={(value) =>
                            setData(
                                'organization_id',
                                value === NO_ORGANIZATION ? '' : value,
                            )
                        }
                    >
                        <SelectTrigger id="committee-organization">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={NO_ORGANIZATION}>
                                {__('None')}
                            </SelectItem>
                            {organizations.map((organization) => (
                                <SelectItem
                                    key={organization.id}
                                    value={organization.id}
                                >
                                    {organization.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
            </div>

            <FormField
                id="committee-objective"
                label={__('Objective')}
                error={errors.objective}
                optional
            >
                <Textarea
                    id="committee-objective"
                    rows={2}
                    value={data.objective}
                    onChange={(e) => setData('objective', e.target.value)}
                />
            </FormField>
            <FormField
                id="committee-outcome"
                label={__('Expected Outcome')}
                error={errors.expected_outcome}
                optional
            >
                <Textarea
                    id="committee-outcome"
                    rows={2}
                    value={data.expected_outcome}
                    onChange={(e) =>
                        setData('expected_outcome', e.target.value)
                    }
                />
            </FormField>
            <FormField
                id="committee-description"
                label={__('Description')}
                error={errors.description}
                optional
            >
                <Textarea
                    id="committee-description"
                    rows={3}
                    value={data.description}
                    onChange={(e) => setData('description', e.target.value)}
                />
            </FormField>
        </RecordFormDialog>
    );
}

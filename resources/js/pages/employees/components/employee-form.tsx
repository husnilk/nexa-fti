import { Link, useForm } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import { Briefcase, GraduationCap, Mail, User } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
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
    store as storeEmployee,
    update as updateEmployee,
} from '@/routes/employees';
import type { Employee } from '@/types/hr';

export const MARITAL_STATUS_OPTIONS = [
    'Married',
    'Not Married',
    'Divorce',
] as const;

export type MaritalStatusOption = (typeof MARITAL_STATUS_OPTIONS)[number];

export type EmployeeFormData = {
    name: string;
    email: string;
    emp_number: string;
    id_card_number: string;
    tax_id_number: string;
    birth_place: string;
    birth_date: string;
    gender: 'male' | 'female';
    religion: string;
    marital_status: string;
    address: string;
    phone: string;
    join_date: string;
    employment_type_id: string;
    supervisor_id: string | null;
    organization_id: string | null;
    status: number;
    specialization: 'lecturer' | 'staff';
    academic_rank: string;
    functional_position_id: string;
    nuptk: string;
    expertise: string;
    position_id: string;
    skills: string;
};

function normalizeMaritalStatus(value?: string | null): MaritalStatusOption {
    if (value === 'Married') {
        return 'Married';
    }

    if (value === 'Divorce' || value === 'Divorced') {
        return 'Divorce';
    }

    return 'Not Married';
}

export function toEmployeeFormData(
    employee?: Employee | any | null,
): EmployeeFormData {
    const isStaff = !!employee?.staff;
    const isLecturer = !!employee?.lecturer;
    const specialization = isStaff && !isLecturer ? 'staff' : 'lecturer';

    return {
        name: employee?.name || '',
        email: employee?.email || '',
        emp_number: employee?.emp_number || '',
        id_card_number: employee?.id_card_number || '',
        tax_id_number: employee?.tax_id_number || '',
        birth_place: employee?.birth_place || '',
        birth_date: employee?.birth_date
            ? employee.birth_date.split('T')[0]
            : '',
        gender: (employee?.gender as 'male' | 'female') || 'male',
        religion: employee?.religion || 'Islam',
        marital_status: normalizeMaritalStatus(employee?.marital_status),
        address: employee?.address || '',
        phone: employee?.phone || '',
        join_date: employee?.join_date ? employee.join_date.split('T')[0] : '',
        employment_type_id: employee?.employment_type_id || '',
        supervisor_id: employee?.supervisor_id || null,
        organization_id: employee?.organization_id || null,
        status: employee?.status !== undefined ? Number(employee.status) : 1,
        specialization,
        academic_rank: employee?.lecturer?.academic_rank || '',
        functional_position_id:
            employee?.lecturer?.functional_position_id || '',
        nuptk: employee?.lecturer?.nuptk || '',
        expertise: employee?.lecturer?.expertise || '',
        position_id: employee?.staff?.position_id || '',
        skills: employee?.staff?.skills || '',
    };
}

export const RELIGION_LABELS: Record<string, string> = {
    Islam: __('Islam'),
    Kristen: __('Christian'),
    Katolik: __('Catholic'),
    Hindu: __('Hindu'),
    Budha: __('Buddhist'),
    Konghucu: __('Confucian'),
    Lainnya: __('Other'),
};

function FormSection({
    icon,
    title,
    description,
    children,
}: {
    icon: ReactNode;
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <section className="rounded-xl border bg-card shadow-xs">
            <div className="flex items-start gap-3 border-b bg-muted/20 px-5 py-3.5">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    {icon}
                </span>
                <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-foreground">
                        {title}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        {description}
                    </p>
                </div>
            </div>
            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
                {children}
            </div>
        </section>
    );
}

function FormField({
    id,
    label,
    required = false,
    error,
    className,
    children,
}: {
    id: string;
    label: string;
    required?: boolean;
    error?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={className ?? 'space-y-1.5'}>
            <Label htmlFor={id}>
                {label}
                {required && <span className="text-destructive"> *</span>}
            </Label>
            {children}
            <InputError message={error} />
        </div>
    );
}

interface EmployeeFormFieldsProps {
    data: EmployeeFormData;
    setData: <K extends keyof EmployeeFormData>(
        key: K,
        value: EmployeeFormData[K],
    ) => void;
    errors: Partial<Record<keyof EmployeeFormData, string>>;
    employmentTypes: any[];
    functionalPositions: any[];
    positions: any[];
    availableSupervisors: any[];
    organizations?: { id: string; name: string }[];
    idPrefix?: string;
}

export function EmployeeFormFields({
    data,
    setData,
    errors,
    employmentTypes,
    functionalPositions,
    positions,
    availableSupervisors,
    organizations = [],
    idPrefix = 'employee',
}: EmployeeFormFieldsProps) {
    return (
        <>
            {/* 1. Personal Information */}
            <FormSection
                icon={<User className="size-4" />}
                title={__('Personal Information')}
                description={__('Identity, birth details, and civil status.')}
            >
                <FormField
                    id={`${idPrefix}-name`}
                    label={__('Full Name')}
                    required
                    error={errors.name}
                >
                    <Input
                        id={`${idPrefix}-name`}
                        placeholder={__('e.g. Dr. Jane Doe')}
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                    />
                </FormField>

                <FormField
                    id={`${idPrefix}-gender`}
                    label={__('Gender')}
                    required
                    error={errors.gender}
                >
                    <Select
                        value={data.gender}
                        onValueChange={(value: 'male' | 'female') =>
                            setData('gender', value)
                        }
                    >
                        <SelectTrigger id={`${idPrefix}-gender`}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="male">{__('Male')}</SelectItem>
                            <SelectItem value="female">
                                {__('Female')}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </FormField>

                <FormField
                    id={`${idPrefix}-birth_place`}
                    label={__('Birth Place')}
                    required
                    error={errors.birth_place}
                >
                    <Input
                        id={`${idPrefix}-birth_place`}
                        placeholder={__('City of birth')}
                        value={data.birth_place}
                        onChange={(e) => setData('birth_place', e.target.value)}
                    />
                </FormField>

                <FormField
                    id={`${idPrefix}-birth_date`}
                    label={__('Birth Date')}
                    required
                    error={errors.birth_date}
                >
                    <Input
                        id={`${idPrefix}-birth_date`}
                        type="date"
                        value={data.birth_date}
                        onChange={(e) => setData('birth_date', e.target.value)}
                    />
                </FormField>

                <FormField
                    id={`${idPrefix}-religion`}
                    label={__('Religion')}
                    required
                    error={errors.religion}
                >
                    <Select
                        value={data.religion}
                        onValueChange={(value) => setData('religion', value)}
                    >
                        <SelectTrigger id={`${idPrefix}-religion`}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.entries(RELIGION_LABELS).map(
                                ([religion, label]) => (
                                    <SelectItem key={religion} value={religion}>
                                        {label}
                                    </SelectItem>
                                ),
                            )}
                        </SelectContent>
                    </Select>
                </FormField>

                <FormField
                    id={`${idPrefix}-marital`}
                    label={__('Marital Status')}
                    required
                    error={errors.marital_status}
                >
                    <Select
                        value={data.marital_status}
                        onValueChange={(value) =>
                            setData('marital_status', value)
                        }
                    >
                        <SelectTrigger id={`${idPrefix}-marital`}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {MARITAL_STATUS_OPTIONS.map((option) => (
                                <SelectItem key={option} value={option}>
                                    {__(option)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>

                <FormField
                    id={`${idPrefix}-id_card_number`}
                    label={__('ID Card (KTP)')}
                    required
                    error={errors.id_card_number}
                >
                    <Input
                        id={`${idPrefix}-id_card_number`}
                        className="font-mono tabular-nums"
                        placeholder={__('16-digit National ID')}
                        value={data.id_card_number}
                        onChange={(e) =>
                            setData('id_card_number', e.target.value)
                        }
                    />
                </FormField>

                <FormField
                    id={`${idPrefix}-tax_id`}
                    label={__('Tax ID (NPWP)')}
                    error={errors.tax_id_number}
                >
                    <Input
                        id={`${idPrefix}-tax_id`}
                        className="font-mono tabular-nums"
                        placeholder={__('Tax Identification Number')}
                        value={data.tax_id_number}
                        onChange={(e) =>
                            setData('tax_id_number', e.target.value)
                        }
                    />
                </FormField>
            </FormSection>

            {/* 2. Contact Information */}
            <FormSection
                icon={<Mail className="size-4" />}
                title={__('Contact Information')}
                description={__(
                    'Official email, phone number, and residential address.',
                )}
            >
                <FormField
                    id={`${idPrefix}-email`}
                    label={__('Work Email')}
                    required
                    error={errors.email}
                >
                    <Input
                        id={`${idPrefix}-email`}
                        type="email"
                        placeholder="jane.doe@university.ac.id"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                    />
                </FormField>

                <FormField
                    id={`${idPrefix}-phone`}
                    label={__('Phone Number')}
                    error={errors.phone}
                >
                    <Input
                        id={`${idPrefix}-phone`}
                        type="tel"
                        placeholder="+62 812 3456 7890"
                        value={data.phone}
                        onChange={(e) => setData('phone', e.target.value)}
                    />
                </FormField>

                <FormField
                    id={`${idPrefix}-address`}
                    label={__('Address')}
                    error={errors.address}
                    className="space-y-1.5 md:col-span-2"
                >
                    <Textarea
                        id={`${idPrefix}-address`}
                        placeholder={__('Residential street address')}
                        rows={2}
                        value={data.address}
                        onChange={(e) => setData('address', e.target.value)}
                    />
                </FormField>
            </FormSection>

            {/* 3. Employment Information */}
            <FormSection
                icon={<Briefcase className="size-4" />}
                title={__('Employment Information')}
                description={__(
                    'Institutional assignment, contract, and reporting line.',
                )}
            >
                <FormField
                    id={`${idPrefix}-emp_number`}
                    label={__('Employee Number (NIP/NIDN)')}
                    required
                    error={errors.emp_number}
                >
                    <Input
                        id={`${idPrefix}-emp_number`}
                        className="font-mono tabular-nums"
                        placeholder={__('e.g. 198501012010121001')}
                        value={data.emp_number}
                        onChange={(e) => setData('emp_number', e.target.value)}
                    />
                </FormField>

                <FormField
                    id={`${idPrefix}-join_date`}
                    label={__('Join Date')}
                    required
                    error={errors.join_date}
                >
                    <Input
                        id={`${idPrefix}-join_date`}
                        type="date"
                        value={data.join_date}
                        onChange={(e) => setData('join_date', e.target.value)}
                    />
                </FormField>

                <FormField
                    id={`${idPrefix}-emp_type`}
                    label={__('Employment Type')}
                    required
                    error={errors.employment_type_id}
                >
                    <Select
                        value={data.employment_type_id}
                        onValueChange={(value) =>
                            setData('employment_type_id', value)
                        }
                    >
                        <SelectTrigger id={`${idPrefix}-emp_type`}>
                            <SelectValue placeholder={__('Select type')} />
                        </SelectTrigger>
                        <SelectContent>
                            {employmentTypes.map((t) => (
                                <SelectItem key={t.id} value={t.id}>
                                    {t.employee_type?.name} /{' '}
                                    {t.employment_contract?.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>

                <FormField
                    id={`${idPrefix}-status`}
                    label={__('Status')}
                    required
                    error={errors.status}
                >
                    <Select
                        value={data.status.toString()}
                        onValueChange={(value) =>
                            setData('status', parseInt(value, 10))
                        }
                    >
                        <SelectTrigger id={`${idPrefix}-status`}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="1">{__('Active')}</SelectItem>
                            <SelectItem value="0">{__('Inactive')}</SelectItem>
                        </SelectContent>
                    </Select>
                </FormField>

                <FormField
                    id={`${idPrefix}-organization`}
                    label={__('Organization')}
                    error={errors.organization_id}
                >
                    <Select
                        value={data.organization_id || 'none'}
                        onValueChange={(value) =>
                            setData(
                                'organization_id',
                                value === 'none' ? null : value,
                            )
                        }
                    >
                        <SelectTrigger id={`${idPrefix}-organization`}>
                            <SelectValue
                                placeholder={__('Select organization')}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="none">{__('None')}</SelectItem>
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

                <FormField
                    id={`${idPrefix}-supervisor`}
                    label={__('Direct Supervisor')}
                    error={errors.supervisor_id}
                >
                    <Select
                        value={data.supervisor_id || 'none'}
                        onValueChange={(value) =>
                            setData(
                                'supervisor_id',
                                value === 'none' ? null : value,
                            )
                        }
                    >
                        <SelectTrigger id={`${idPrefix}-supervisor`}>
                            <SelectValue
                                placeholder={__('Select supervisor')}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="none">{__('None')}</SelectItem>
                            {availableSupervisors.map((supervisor) => (
                                <SelectItem
                                    key={supervisor.id}
                                    value={supervisor.id}
                                >
                                    {supervisor.name} ({supervisor.emp_number})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </FormField>
            </FormSection>

            {/* 4. Professional Specification */}
            <FormSection
                icon={<GraduationCap className="size-4" />}
                title={__('Professional Specification')}
                description={__('Academic or administrative role details.')}
            >
                <FormField
                    id={`${idPrefix}-specialization`}
                    label={__('Employee Category')}
                    required
                    error={errors.specialization}
                >
                    <Select
                        value={data.specialization}
                        onValueChange={(value: 'lecturer' | 'staff') =>
                            setData('specialization', value)
                        }
                    >
                        <SelectTrigger id={`${idPrefix}-specialization`}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="lecturer">
                                {__('Lecturer')}
                            </SelectItem>
                            <SelectItem value="staff">{__('Staff')}</SelectItem>
                        </SelectContent>
                    </Select>
                </FormField>

                {data.specialization === 'lecturer' ? (
                    <>
                        <FormField
                            id={`${idPrefix}-nuptk`}
                            label="NUPTK"
                            error={errors.nuptk}
                        >
                            <Input
                                id={`${idPrefix}-nuptk`}
                                className="font-mono tabular-nums"
                                placeholder="Nomor Unik Pendidik dan Tenaga Kependidikan"
                                value={data.nuptk}
                                onChange={(e) =>
                                    setData('nuptk', e.target.value)
                                }
                            />
                        </FormField>

                        <FormField
                            id={`${idPrefix}-rank`}
                            label={__('Academic Rank')}
                            error={errors.academic_rank}
                        >
                            <Input
                                id={`${idPrefix}-rank`}
                                placeholder={__('e.g. Asisten Ahli, Lektor')}
                                value={data.academic_rank}
                                onChange={(e) =>
                                    setData('academic_rank', e.target.value)
                                }
                            />
                        </FormField>

                        <FormField
                            id={`${idPrefix}-func`}
                            label={__('Functional Position')}
                            error={errors.functional_position_id}
                        >
                            <Select
                                value={data.functional_position_id || 'none'}
                                onValueChange={(value) =>
                                    setData(
                                        'functional_position_id',
                                        value === 'none' ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger id={`${idPrefix}-func`}>
                                    <SelectValue
                                        placeholder={__('Select level')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">
                                        {__('None')}
                                    </SelectItem>
                                    {functionalPositions.map((position) => (
                                        <SelectItem
                                            key={position.id}
                                            value={position.id}
                                        >
                                            {__(':name (Lvl :level)', {
                                                name: position.name,
                                                level: position.level,
                                            })}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </FormField>

                        <FormField
                            id={`${idPrefix}-expertise`}
                            label={__('Area of Expertise')}
                            error={errors.expertise}
                            className="space-y-1.5 md:col-span-2"
                        >
                            <Textarea
                                id={`${idPrefix}-expertise`}
                                placeholder={__(
                                    'Specializations, research interests, and domain expertise',
                                )}
                                rows={2}
                                value={data.expertise}
                                onChange={(e) =>
                                    setData('expertise', e.target.value)
                                }
                            />
                        </FormField>
                    </>
                ) : (
                    <>
                        <FormField
                            id={`${idPrefix}-pos`}
                            label={__('Structural Position')}
                            error={errors.position_id}
                        >
                            <Select
                                value={data.position_id || 'none'}
                                onValueChange={(value) =>
                                    setData(
                                        'position_id',
                                        value === 'none' ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger id={`${idPrefix}-pos`}>
                                    <SelectValue
                                        placeholder={__('Select position')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">
                                        {__('None')}
                                    </SelectItem>
                                    {positions.map((position) => (
                                        <SelectItem
                                            key={position.id}
                                            value={position.id}
                                        >
                                            {position.name}{' '}
                                            {position.grade
                                                ? __('(Grade :grade)', {
                                                      grade: position.grade,
                                                  })
                                                : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </FormField>

                        <FormField
                            id={`${idPrefix}-skills`}
                            label={__('Key Skills')}
                            error={errors.skills}
                            className="space-y-1.5 md:col-span-2"
                        >
                            <Textarea
                                id={`${idPrefix}-skills`}
                                placeholder={__(
                                    'Relevant technical, organizational, and operational skills',
                                )}
                                rows={2}
                                value={data.skills}
                                onChange={(e) =>
                                    setData('skills', e.target.value)
                                }
                            />
                        </FormField>
                    </>
                )}
            </FormSection>
        </>
    );
}

interface EmployeeFormProps {
    /** The employee being edited; omit to add a new one. */
    employee?: Employee | any | null;
    employmentTypes: any[];
    functionalPositions: any[];
    positions: any[];
    supervisors: any[];
    organizations?: { id: string; name: string }[];
    /** Where Cancel leads. */
    cancelHref: NonNullable<InertiaLinkProps['href']>;
}

/**
 * The add / edit employee form, laid out for a full page. The server redirects
 * to the employee's detail page after saving.
 */
export function EmployeeForm({
    employee,
    employmentTypes,
    functionalPositions,
    positions,
    supervisors,
    organizations = [],
    cancelHref,
}: EmployeeFormProps) {
    const isEdit = !!employee?.id;

    const { data, setData, post, patch, processing, errors } =
        useForm<EmployeeFormData>(toEmployeeFormData(employee));

    function handleSubmit(e: FormEvent) {
        e.preventDefault();

        if (isEdit) {
            patch(updateEmployee.url(employee.id));
        } else {
            post(storeEmployee.url());
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <EmployeeFormFields
                data={data}
                setData={setData}
                errors={errors}
                employmentTypes={employmentTypes}
                functionalPositions={functionalPositions}
                positions={positions}
                availableSupervisors={supervisors}
                organizations={organizations}
            />

            <div className="sticky bottom-0 z-10 -mx-4 flex flex-col-reverse gap-2 border-t bg-background/95 px-4 py-4 backdrop-blur sm:flex-row sm:justify-end">
                <Button
                    type="button"
                    variant="outline"
                    disabled={processing}
                    asChild
                >
                    <Link href={cancelHref}>{__('Cancel')}</Link>
                </Button>
                <Button
                    type="submit"
                    disabled={processing}
                    className="cursor-pointer"
                >
                    {processing
                        ? isEdit
                            ? __('Saving Changes...')
                            : __('Creating...')
                        : isEdit
                          ? __('Save Changes')
                          : __('Create Employee')}
                </Button>
            </div>
        </form>
    );
}

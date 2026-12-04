import { useForm } from '@inertiajs/react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect } from 'react';
import StudentController from '@/actions/App/Http/Controllers/Hr/StudentController';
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
    genderLabels,
    toDateInput,
} from '@/pages/employees/components/employee-utils';
import {
    religionLabels,
    studentStatuses,
    studentStatusLabels,
} from '@/pages/students/components/student-utils';
import type {
    Student,
    StudentFormOption,
    StudentStatus,
} from '@/types/student';

type StudentFormData = {
    name: string;
    reg_no: string;
    reg_date: string;
    birth_place: string;
    birth_date: string;
    gender: 'male' | 'female';
    religion: string;
    email: string;
    campus_email: string;
    phone_no: string;
    home_address: string;
    home_town: string;
    home_province: string;
    home_postalcode: string;
    current_address: string;
    current_town: string;
    current_province: string;
    current_postalcode: string;
    department_id: string;
    year: string;
    status: StudentStatus;
    advisor_id: string;
    photo: File | null;
};

const NO_ADVISOR = 'none';

function toFormData(student?: Student | null): StudentFormData {
    return {
        name: student?.name ?? '',
        reg_no: student?.reg_no ?? '',
        reg_date: toDateInput(student?.reg_date),
        birth_place: student?.birth_place ?? '',
        birth_date: toDateInput(student?.birth_date),
        gender: student?.gender ?? 'male',
        religion: student?.religion ?? 'Islam',
        email: student?.email ?? '',
        campus_email: student?.campus_email ?? '',
        phone_no: student?.phone_no ?? '',
        home_address: student?.home_address ?? '',
        home_town: student?.home_town ?? '',
        home_province: student?.home_province ?? '',
        home_postalcode: student?.home_postalcode ?? '',
        current_address: student?.current_address ?? '',
        current_town: student?.current_town ?? '',
        current_province: student?.current_province ?? '',
        current_postalcode: student?.current_postalcode ?? '',
        department_id: student?.department_id ?? '',
        year: student?.year
            ? String(student.year)
            : String(new Date().getFullYear()),
        status: student?.status ?? 'active',
        advisor_id: student?.advisor_id ?? '',
        photo: null,
    };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="space-y-4 rounded-lg border bg-card/50 p-5 shadow-xs">
            <h3 className="border-b pb-2 text-base font-semibold text-foreground">
                {title}
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {children}
            </div>
        </div>
    );
}

function Field({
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

/**
 * Create or edit a student in a dialog, like the employee form.
 */
export function StudentFormModal({
    open,
    onOpenChange,
    student,
    departments,
    advisors,
    onSuccess,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    student: Student | null;
    departments: StudentFormOption[];
    advisors: StudentFormOption[];
    onSuccess?: () => void;
}) {
    const isEdit = !!student;
    const { data, setData, post, transform, processing, errors, clearErrors } =
        useForm<StudentFormData>(toFormData(student));

    useEffect(() => {
        if (open) {
            setData(toFormData(student));
            clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, student]);

    function handleSubmit(event: FormEvent): void {
        event.preventDefault();

        transform((values) => ({
            ...values,
            advisor_id: values.advisor_id || null,
            ...(isEdit ? { _method: 'patch' } : {}),
        }));

        post(
            isEdit
                ? StudentController.update.url(student.id)
                : StudentController.store.url(),
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                    onSuccess?.();
                },
            },
        );
    }

    function text(field: keyof StudentFormData) {
        return {
            id: `student-${field}`,
            value: data[field] as string,
            onChange: (
                event: React.ChangeEvent<
                    HTMLInputElement | HTMLTextAreaElement
                >,
            ) => setData(field, event.target.value as never),
        };
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto p-0 sm:max-w-4xl">
                <form onSubmit={handleSubmit}>
                    <DialogHeader className="border-b p-6 pb-4">
                        <DialogTitle className="text-xl font-bold">
                            {isEdit
                                ? __('Edit Student: :name', {
                                      name: student.name,
                                  })
                                : __('Add Student')}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? __(
                                      'Update the student profile, academic details and addresses.',
                                  )
                                : __(
                                      'Register a new student. A user account is created with the default password.',
                                  )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-6 p-6">
                        <Section title={__('Personal Information')}>
                            <Field
                                id="student-name"
                                label={__('Full Name')}
                                required
                                error={errors.name}
                            >
                                <Input {...text('name')} />
                            </Field>
                            <Field
                                id="student-gender"
                                label={__('Gender')}
                                required
                                error={errors.gender}
                            >
                                <Select
                                    value={data.gender}
                                    onValueChange={(value) =>
                                        setData(
                                            'gender',
                                            value as 'male' | 'female',
                                        )
                                    }
                                >
                                    <SelectTrigger id="student-gender">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(['male', 'female'] as const).map(
                                            (gender) => (
                                                <SelectItem
                                                    key={gender}
                                                    value={gender}
                                                >
                                                    {genderLabels[gender]}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>
                            </Field>
                            <Field
                                id="student-birth_place"
                                label={__('Place of Birth')}
                                required
                                error={errors.birth_place}
                            >
                                <Input {...text('birth_place')} />
                            </Field>
                            <Field
                                id="student-birth_date"
                                label={__('Date of Birth')}
                                required
                                error={errors.birth_date}
                            >
                                <Input type="date" {...text('birth_date')} />
                            </Field>
                            <Field
                                id="student-religion"
                                label={__('Religion')}
                                required
                                error={errors.religion}
                            >
                                <Select
                                    value={data.religion}
                                    onValueChange={(value) =>
                                        setData('religion', value)
                                    }
                                >
                                    <SelectTrigger id="student-religion">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {Object.entries(religionLabels).map(
                                            ([value, label]) => (
                                                <SelectItem
                                                    key={value}
                                                    value={value}
                                                >
                                                    {label}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>
                            </Field>
                            <Field
                                id="student-photo"
                                label={__('Photo (JPG/PNG, max 2 MB)')}
                                error={errors.photo}
                            >
                                <Input
                                    id="student-photo"
                                    type="file"
                                    accept="image/jpeg,image/png"
                                    onChange={(event) =>
                                        setData(
                                            'photo',
                                            event.target.files?.[0] ?? null,
                                        )
                                    }
                                />
                            </Field>
                        </Section>

                        <Section title={__('Academic Information')}>
                            <Field
                                id="student-reg_no"
                                label={__('Registration Number (NIM)')}
                                required
                                error={errors.reg_no}
                            >
                                <Input {...text('reg_no')} />
                            </Field>
                            <Field
                                id="student-reg_date"
                                label={__('Registration Date')}
                                required
                                error={errors.reg_date}
                            >
                                <Input type="date" {...text('reg_date')} />
                            </Field>
                            <Field
                                id="student-department_id"
                                label={__('Department')}
                                required
                                error={errors.department_id}
                            >
                                <Select
                                    value={data.department_id}
                                    onValueChange={(value) =>
                                        setData('department_id', value)
                                    }
                                >
                                    <SelectTrigger id="student-department_id">
                                        <SelectValue
                                            placeholder={__(
                                                'Select department',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {departments.map((department) => (
                                            <SelectItem
                                                key={department.id}
                                                value={department.id}
                                            >
                                                {department.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                            <Field
                                id="student-advisor_id"
                                label={__('Academic Advisor')}
                                error={errors.advisor_id}
                            >
                                <Select
                                    value={data.advisor_id || NO_ADVISOR}
                                    onValueChange={(value) =>
                                        setData(
                                            'advisor_id',
                                            value === NO_ADVISOR ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger id="student-advisor_id">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={NO_ADVISOR}>
                                            {__('Not Assigned')}
                                        </SelectItem>
                                        {advisors.map((advisor) => (
                                            <SelectItem
                                                key={advisor.id}
                                                value={advisor.id}
                                            >
                                                {advisor.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                            <Field
                                id="student-year"
                                label={__('Entry Year')}
                                required
                                error={errors.year}
                            >
                                <Input type="number" {...text('year')} />
                            </Field>
                            <Field
                                id="student-status"
                                label={__('Status')}
                                required
                                error={errors.status}
                            >
                                <Select
                                    value={data.status}
                                    onValueChange={(value) =>
                                        setData(
                                            'status',
                                            value as StudentStatus,
                                        )
                                    }
                                >
                                    <SelectTrigger id="student-status">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {studentStatuses.map((status) => (
                                            <SelectItem
                                                key={status}
                                                value={status}
                                            >
                                                {studentStatusLabels[status]}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                        </Section>

                        <Section title={__('Contact')}>
                            <Field
                                id="student-email"
                                label={__('Personal Email')}
                                required
                                error={errors.email}
                            >
                                <Input type="email" {...text('email')} />
                            </Field>
                            <Field
                                id="student-campus_email"
                                label={__('Campus Email')}
                                error={errors.campus_email}
                            >
                                <Input type="email" {...text('campus_email')} />
                            </Field>
                            <Field
                                id="student-phone_no"
                                label={__('Phone')}
                                error={errors.phone_no}
                            >
                                <Input {...text('phone_no')} />
                            </Field>
                        </Section>

                        {(['home', 'current'] as const).map((kind) => (
                            <Section
                                key={kind}
                                title={
                                    kind === 'home'
                                        ? __('Home Address')
                                        : __('Current Address')
                                }
                            >
                                <Field
                                    id={`student-${kind}_address`}
                                    label={__('Address')}
                                    error={errors[`${kind}_address`]}
                                    className="space-y-1.5 md:col-span-2"
                                >
                                    <Textarea
                                        rows={2}
                                        {...text(`${kind}_address`)}
                                    />
                                </Field>
                                <Field
                                    id={`student-${kind}_town`}
                                    label={__('Town / City')}
                                    error={errors[`${kind}_town`]}
                                >
                                    <Input {...text(`${kind}_town`)} />
                                </Field>
                                <Field
                                    id={`student-${kind}_province`}
                                    label={__('Province')}
                                    error={errors[`${kind}_province`]}
                                >
                                    <Input {...text(`${kind}_province`)} />
                                </Field>
                                <Field
                                    id={`student-${kind}_postalcode`}
                                    label={__('Postal Code')}
                                    error={errors[`${kind}_postalcode`]}
                                >
                                    <Input {...text(`${kind}_postalcode`)} />
                                </Field>
                            </Section>
                        ))}
                    </div>

                    <DialogFooter className="border-t bg-muted/20 p-6 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            {__('Cancel')}
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing
                                ? isEdit
                                    ? __('Saving Changes...')
                                    : __('Creating...')
                                : isEdit
                                  ? __('Save Changes')
                                  : __('Create Student')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

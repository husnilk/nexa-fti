import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, UserPen } from 'lucide-react';
import { PageHeader } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { EmployeeForm } from '@/pages/employees/components/employee-form';
import {
    index as employeesIndex,
    show as employeeShow,
} from '@/routes/employees';
import type { Employee } from '@/types/hr';

type PageProps = {
    employee: Employee;
    employmentTypes: any[];
    functionalPositions: any[];
    positions: any[];
    supervisors: any[];
    organizations: { id: string; name: string }[];
};

export default function EmployeeEdit({
    employee,
    employmentTypes,
    functionalPositions,
    positions,
    supervisors,
    organizations,
}: PageProps) {
    return (
        <>
            <Head title={__('Edit Employee: :name', { name: employee.name })} />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 pt-6">
                <PageHeader
                    icon={<UserPen />}
                    title={__('Edit Employee: :name', { name: employee.name })}
                    description={__(
                        'Update employee profile details, employment settings, and professional specification.',
                    )}
                >
                    <Link
                        href={employeeShow(employee.id)}
                        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Employee')}
                    </Link>
                </PageHeader>

                <EmployeeForm
                    employee={employee}
                    employmentTypes={employmentTypes}
                    functionalPositions={functionalPositions}
                    positions={positions}
                    supervisors={supervisors}
                    organizations={organizations}
                    cancelHref={employeeShow(employee.id)}
                />
            </div>
        </>
    );
}

EmployeeEdit.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Employees'), href: employeesIndex() },
        { title: __('Edit'), href: '' },
    ],
};

import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { EmployeeForm } from '@/pages/employees/components/employee-form';
import {
    create as employeeCreate,
    index as employeesIndex,
} from '@/routes/employees';

type PageProps = {
    employmentTypes: any[];
    functionalPositions: any[];
    positions: any[];
    supervisors: any[];
    organizations: { id: string; name: string }[];
};

export default function EmployeeCreate({
    employmentTypes,
    functionalPositions,
    positions,
    supervisors,
    organizations,
}: PageProps) {
    return (
        <>
            <Head title={__('Add Employee')} />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 pt-6">
                <PageHeader
                    icon={<UserPlus />}
                    title={__('Add Employee')}
                    description={__(
                        'Onboard a new lecturer or staff member to the institution.',
                    )}
                >
                    <Link
                        href={employeesIndex()}
                        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Employees')}
                    </Link>
                </PageHeader>

                <EmployeeForm
                    employmentTypes={employmentTypes}
                    functionalPositions={functionalPositions}
                    positions={positions}
                    supervisors={supervisors}
                    organizations={organizations}
                    cancelHref={employeesIndex()}
                />
            </div>
        </>
    );
}

EmployeeCreate.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Employees'), href: employeesIndex() },
        { title: __('Add Employee'), href: employeeCreate() },
    ],
};

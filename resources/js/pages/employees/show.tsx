import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { EmployeeAccountsCard } from '@/pages/employees/components/employee-accounts-card';
import { EmployeeProfile } from '@/pages/employees/components/employee-profile';
import { EmployeeSyncMenu } from '@/pages/employees/components/employee-sync-menu';
import { can } from '@/pages/employees/components/employee-utils';
import {
    edit as employeeEdit,
    index as employeesIndex,
} from '@/routes/employees';
import type { Auth } from '@/types';
import type {
    EmployeeAccountLink,
    LinkableAccount,
    SyncAccount,
} from '@/types/account';
import type {
    EmployeeActivities,
    EmployeeDetail,
    EmployeeRank,
    FunctionalPositionOption,
    NamedRecord,
} from '@/types/hr';

type PageProps = {
    auth: Auth;
    employee: EmployeeDetail;
    positions: NamedRecord[];
    functionalPositions: FunctionalPositionOption[];
    nomenclatureClassifications: NamedRecord[];
    ranks: EmployeeRank[];
    /** The employee's accounts; null unless the user holds hr.admin. */
    employeeAccounts: EmployeeAccountLink[] | null;
    /** Every account; null unless the user holds hr.admin. */
    accounts: LinkableAccount[] | null;
    /** The accounts linked to the employee; empty unless the user can update them. */
    syncAccounts: SyncAccount[];
    activities: EmployeeActivities;
    can: { update: boolean; manageAccounts: boolean };
};

export default function EmployeeShow({
    auth,
    employee,
    positions,
    functionalPositions,
    nomenclatureClassifications,
    ranks,
    employeeAccounts,
    accounts,
    syncAccounts,
    activities,
    can: abilities,
}: PageProps) {
    const canManage = can(auth, 'hr.manage');

    return (
        <>
            <Head title={employee.name} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={employeesIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Employees')}
                </Link>

                <EmployeeProfile
                    employee={employee}
                    activities={activities}
                    positions={positions}
                    functionalPositions={functionalPositions}
                    nomenclatureClassifications={nomenclatureClassifications}
                    ranks={ranks}
                    canManage={canManage}
                    actions={
                        abilities.update && (
                            <>
                                <Button
                                    variant="outline"
                                    asChild
                                    className="gap-2"
                                >
                                    <Link href={employeeEdit(employee.id)}>
                                        <Pencil className="size-4" />
                                        {__('Edit')}
                                    </Link>
                                </Button>
                                <EmployeeSyncMenu
                                    employeeId={employee.id}
                                    accounts={syncAccounts}
                                />
                            </>
                        )
                    }
                    overviewFooter={
                        abilities.manageAccounts &&
                        employeeAccounts &&
                        accounts && (
                            <EmployeeAccountsCard
                                employeeId={employee.id}
                                links={employeeAccounts}
                                accounts={accounts}
                            />
                        )
                    }
                />
            </div>
        </>
    );
}

EmployeeShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Employees'), href: employeesIndex() },
        { title: __('Detail'), href: '' },
    ],
};

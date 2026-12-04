import { Head, usePage } from '@inertiajs/react';
import { UserRound } from 'lucide-react';
import { EmptyState, PageHeader } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import { EmployeeProfile } from '@/pages/employees/components/employee-profile';
import { can } from '@/pages/employees/components/employee-utils';
import { myProfile } from '@/routes';
import type { Auth } from '@/types';
import type { DashboardMyProfile } from '@/types/dashboard';

type PageProps = {
    /** The signed-in user's employee profile; null when they are not an employee. */
    profile: DashboardMyProfile | null;
};

export default function MyProfile({ profile }: PageProps) {
    const { auth } = usePage<{ auth: Auth }>().props;

    return (
        <>
            <Head title={__('My Profile')} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <PageHeader
                    icon={<UserRound />}
                    title={__('My Profile')}
                    description={__(
                        'Your personal, employment, career, education and academic records. Contact HR to correct anything that is wrong.',
                    )}
                />

                {profile ? (
                    <EmployeeProfile
                        employee={profile.employee}
                        activities={profile.activities}
                        linkSupervisor={can(auth, 'hr.view')}
                        titleAs="h2"
                    />
                ) : (
                    <div className="rounded-lg border bg-card shadow-xs">
                        <EmptyState
                            icon={<UserRound className="size-5" />}
                            title={__('No employee profile')}
                            description={__(
                                'Your account is not linked to an employee record. Contact HR if this is wrong.',
                            )}
                        />
                    </div>
                )}
            </div>
        </>
    );
}

MyProfile.layout = {
    breadcrumbs: [{ title: __('My Profile'), href: myProfile() }],
};

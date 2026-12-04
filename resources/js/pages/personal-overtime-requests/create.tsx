import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Clock } from 'lucide-react';
import PersonalOvertimeRequestController from '@/actions/App/Http/Controllers/PersonalOvertimeRequestController';
import { PageHeader } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import type {
    ApprovalRoute,
    EmployeeOption,
    ScheduleRules,
} from '@/pages/personal-overtime-requests/components/overtime-request-form';
import { OvertimeRequestForm } from '@/pages/personal-overtime-requests/components/overtime-request-form';
import { index as personalOvertimeIndex } from '@/routes/personal-overtime-requests';

type PageProps = {
    employees: EmployeeOption[];
    currentEmployeeId: string;
    approvalRoute: ApprovalRoute;
    scheduleRules: ScheduleRules;
};

export default function PersonalOvertimeRequestCreate({
    employees,
    currentEmployeeId,
    approvalRoute,
    scheduleRules,
}: PageProps) {
    return (
        <>
            <Head title={__('New Overtime Request')} />

            <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6">
                <PageHeader
                    title={__('New Overtime Request')}
                    description={__(
                        'Submit a new overtime request for approval.',
                    )}
                    icon={<Clock />}
                >
                    <Link
                        href={personalOvertimeIndex()}
                        className="mb-4 inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to My Overtime Requests')}
                    </Link>
                </PageHeader>

                <OvertimeRequestForm
                    employees={employees}
                    currentEmployeeId={currentEmployeeId}
                    approvalRoute={approvalRoute}
                    scheduleRules={scheduleRules}
                    submitUrl={PersonalOvertimeRequestController.store.url()}
                    cancelUrl={personalOvertimeIndex.url()}
                />
            </div>
        </>
    );
}

PersonalOvertimeRequestCreate.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('My Overtime Requests'), href: personalOvertimeIndex() },
        { title: __('New Request'), href: '' },
    ],
};

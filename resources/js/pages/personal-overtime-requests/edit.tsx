import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Clock } from 'lucide-react';
import PersonalOvertimeRequestController from '@/actions/App/Http/Controllers/PersonalOvertimeRequestController';
import { PageHeader } from '@/components/management-ui';
import { __ } from '@/lib/i18n';
import type {
    EmployeeOption,
    ScheduleRules,
} from '@/pages/personal-overtime-requests/components/overtime-request-form';
import { OvertimeRequestForm } from '@/pages/personal-overtime-requests/components/overtime-request-form';
import {
    index as personalOvertimeIndex,
    show as personalOvertimeShow,
} from '@/routes/personal-overtime-requests';
import type { OvertimeRequest } from '@/types';

type PageProps = {
    overtimeRequest: OvertimeRequest;
    employees: EmployeeOption[];
    currentEmployeeId: string;
    scheduleRules: ScheduleRules;
};

export default function PersonalOvertimeRequestEdit({
    overtimeRequest,
    employees,
    currentEmployeeId,
    scheduleRules,
}: PageProps) {
    const showUrl = personalOvertimeShow.url(overtimeRequest.id);

    return (
        <>
            <Head
                title={__('Edit Overtime Request - :number', {
                    number: overtimeRequest.request_number,
                })}
            />

            <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6">
                <PageHeader
                    title={__('Edit Overtime Request')}
                    description={__(
                        'Modify your pending overtime request: :number',
                        { number: overtimeRequest.request_number },
                    )}
                    icon={<Clock />}
                >
                    <Link
                        href={showUrl}
                        className="mb-4 inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Request Details')}
                    </Link>
                </PageHeader>

                <OvertimeRequestForm
                    overtimeRequest={overtimeRequest}
                    employees={employees}
                    currentEmployeeId={currentEmployeeId}
                    scheduleRules={scheduleRules}
                    submitUrl={PersonalOvertimeRequestController.update.url(
                        overtimeRequest.id,
                    )}
                    cancelUrl={showUrl}
                />
            </div>
        </>
    );
}

PersonalOvertimeRequestEdit.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('My Overtime Requests'), href: personalOvertimeIndex() },
        { title: __('Edit Request'), href: '' },
    ],
};

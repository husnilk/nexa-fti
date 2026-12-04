import { __ } from '@/lib/i18n';
import type { LeaveRequestFormProps } from '@/pages/personal-leave-requests/components/leave-request-form';
import { LeaveRequestForm } from '@/pages/personal-leave-requests/components/leave-request-form';
import {
    create as personalLeaveCreate,
    index as personalLeaveIndex,
} from '@/routes/personal-leave-requests';

export default function PersonalLeaveRequestCreate(
    props: LeaveRequestFormProps,
) {
    return (
        <LeaveRequestForm
            {...props}
            title={__('New Leave Request')}
            description={__(
                'Choose the leave type and dates. Working days and your remaining quota are calculated for you.',
            )}
            backHref={personalLeaveIndex()}
            backLabel={__('Back to My Leave Requests')}
        />
    );
}

PersonalLeaveRequestCreate.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('My Leave Requests'), href: personalLeaveIndex() },
        { title: __('New Request'), href: personalLeaveCreate() },
    ],
};

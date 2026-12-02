import { __ } from '@/lib/i18n';
import type {
    EditableLeaveRequest,
    LeaveRequestFormProps,
} from '@/pages/personal-leave-requests/components/leave-request-form';
import { LeaveRequestForm } from '@/pages/personal-leave-requests/components/leave-request-form';
import {
    index as personalLeaveIndex,
    show as personalLeaveShow,
} from '@/routes/personal-leave-requests';

export default function PersonalLeaveRequestEdit({
    leaveRequest,
    ...props
}: LeaveRequestFormProps & { leaveRequest: EditableLeaveRequest }) {
    const isDraft = leaveRequest.status === 'draft';

    return (
        <LeaveRequestForm
            {...props}
            leaveRequest={leaveRequest}
            title={isDraft ? __('Edit Draft') : __('Edit Leave Request')}
            description={
                isDraft
                    ? __(
                          'Finish the request and submit it for approval, or keep it as a draft.',
                      )
                    : __(
                          'Your request is awaiting your direct supervisor. Changes keep it in the approval queue.',
                      )
            }
            backHref={personalLeaveShow(leaveRequest.id)}
            backLabel={__('Back to Request')}
        />
    );
}

PersonalLeaveRequestEdit.layout = {
    breadcrumbs: [
        { title: __('Self-Service'), href: '#' },
        { title: __('My Leave Requests'), href: personalLeaveIndex() },
        { title: __('Edit'), href: '' },
    ],
};

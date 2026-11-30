import { router, useForm } from '@inertiajs/react';
import {
    Building2,
    CircleCheck,
    CircleX,
    Mail,
    Phone,
    UserPlus,
    UserRound,
    Users,
} from 'lucide-react';
import { SectionCard } from '@/components/management-ui';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { timeOf } from '@/pages/employee-attendances/components/attendance-utils';
import {
    ConfirmDeleteDialog,
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import { useRecordManager } from '@/pages/employees/components/use-record-manager';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import {
    destroy as guestDestroy,
    store as guestStore,
    update as guestUpdate,
} from '@/routes/meeting-external-participants';
import {
    destroy as participantDestroy,
    store as participantStore,
    update as participantUpdate,
} from '@/routes/meeting-participants';
import type {
    AcademicPerson,
    MeetingAttendanceStatus,
    MeetingExternalParticipant,
    MeetingGuestRole,
    MeetingParticipant,
    MeetingParticipantRole,
} from '@/types';
import {
    AttendanceBadge,
    attendanceLabels,
    guestRoleLabels,
    keysOf,
    participantRoleLabels,
    toDateTimeInput,
} from './meeting-utils';
import { AddButton, RowMenu, SectionEmptyNote } from './row-menu';

/** A select bound to one of the enum fields of a form. */
function EnumSelect<T extends string>({
    id,
    value,
    labels,
    onChange,
}: {
    id: string;
    value: T;
    labels: Record<T, string>;
    onChange: (value: T) => void;
}) {
    return (
        <Select value={value} onValueChange={(next) => onChange(next as T)}>
            <SelectTrigger id={id}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {keysOf(labels).map((option) => (
                    <SelectItem key={option} value={option}>
                        {__(labels[option])}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

/** Check-in and check-out inputs shared by both participant forms. */
function AttendanceTimes({
    prefix,
    checkIn,
    checkOut,
    errors,
    onChange,
}: {
    prefix: string;
    checkIn: string;
    checkOut: string;
    errors: Partial<Record<'check_in_time' | 'check_out_time', string>>;
    onChange: (
        field: 'check_in_time' | 'check_out_time',
        value: string,
    ) => void;
}) {
    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <FormField
                id={`${prefix}-check-in`}
                label={__('Check-in')}
                error={errors.check_in_time}
                optional
            >
                <Input
                    id={`${prefix}-check-in`}
                    type="datetime-local"
                    value={checkIn}
                    onChange={(e) => onChange('check_in_time', e.target.value)}
                />
            </FormField>
            <FormField
                id={`${prefix}-check-out`}
                label={__('Check-out')}
                error={errors.check_out_time}
                optional
            >
                <Input
                    id={`${prefix}-check-out`}
                    type="datetime-local"
                    value={checkOut}
                    onChange={(e) => onChange('check_out_time', e.target.value)}
                />
            </FormField>
        </div>
    );
}

/** "Checked in 09:02", shown under a participant who attended. */
function CheckInNote({ checkIn }: { checkIn: string | null }) {
    if (!checkIn) {
        return null;
    }

    return (
        <span className="text-xs text-muted-foreground tabular-nums">
            {__('Checked in :time', { time: timeOf(checkIn) })}
        </span>
    );
}

/**
 * Quick "mark attended / absent" actions. They resend the record with only
 * the attendance changed, and stamp the check-in when marking attended.
 */
function attendanceActions(
    current: MeetingAttendanceStatus,
    send: (status: MeetingAttendanceStatus) => void,
) {
    const actions = [];

    if (current !== 'attended') {
        actions.push({
            label: __('Mark as Attended'),
            icon: <CircleCheck className="size-4" />,
            onSelect: () => send('attended'),
        });
    }

    if (current !== 'absent') {
        actions.push({
            label: __('Mark as Absent'),
            icon: <CircleX className="size-4" />,
            onSelect: () => send('absent'),
        });
    }

    return actions;
}

/** Now as `YYYY-MM-DD HH:MM:SS` in local time. */
function nowStamp(): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');

    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:00`;
}

type ParticipantForm = {
    meeting_id: string;
    user_id: string;
    role: MeetingParticipantRole;
    attendance_status: MeetingAttendanceStatus;
    check_in_time: string;
    check_out_time: string;
    notes: string;
};

/** Staff invited to the meeting, with their role and attendance. */
export function StaffParticipantsCard({
    meetingId,
    participants,
    people,
    mayManage,
}: {
    meetingId: string;
    participants: MeetingParticipant[];
    people: AcademicPerson[];
    mayManage: boolean;
}) {
    const getInitials = useInitials();
    const form = useForm<ParticipantForm>({
        meeting_id: meetingId,
        user_id: '',
        role: 'participant',
        attendance_status: 'invited',
        check_in_time: '',
        check_out_time: '',
        notes: '',
    });
    const manager = useRecordManager<ParticipantForm, MeetingParticipant>({
        form,
        storeUrl: participantStore.url(),
        updateUrl: (id) => participantUpdate.url(String(id)),
        destroyUrl: (id) => participantDestroy.url(String(id)),
        multipart: false,
        toFormData: (participant) => ({
            meeting_id: meetingId,
            user_id: participant.user_id,
            role: participant.role,
            attendance_status: participant.attendance_status,
            check_in_time: toDateTimeInput(participant.check_in_time),
            check_out_time: toDateTimeInput(participant.check_out_time),
            notes: participant.notes ?? '',
        }),
    });

    const invitedIds = new Set(participants.map((p) => p.user_id));
    const candidates = people.filter((person) => !invitedIds.has(person.id));
    const attended = participants.filter(
        (p) => p.attendance_status === 'attended',
    ).length;

    function markAttendance(
        participant: MeetingParticipant,
        status: MeetingAttendanceStatus,
    ): void {
        router.patch(
            participantUpdate.url(participant.id),
            {
                role: participant.role,
                attendance_status: status,
                check_in_time:
                    status === 'attended'
                        ? (participant.check_in_time ?? nowStamp())
                        : participant.check_in_time,
                check_out_time: participant.check_out_time,
                notes: participant.notes,
            },
            { preserveScroll: true },
        );
    }

    return (
        <>
            <SectionCard
                title={__('Staff Participants (:attended/:count attended)', {
                    attended,
                    count: participants.length,
                })}
                icon={<Users className="size-4" />}
                flush
                action={
                    mayManage && (
                        <AddButton
                            label={__('Invite')}
                            icon={<UserPlus className="size-3.5" />}
                            onClick={manager.openCreate}
                        />
                    )
                }
            >
                {participants.length === 0 ? (
                    <SectionEmptyNote>
                        {__('No staff invited yet.')}
                    </SectionEmptyNote>
                ) : (
                    <ul className="divide-y">
                        {participants.map((participant) => (
                            <li
                                key={participant.id}
                                className="flex items-center gap-3 px-6 py-3"
                            >
                                <Avatar className="size-9">
                                    <AvatarFallback className="bg-primary/10 text-xs text-primary">
                                        {getInitials(
                                            participant.user?.name ?? '?',
                                        )}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-foreground">
                                        {participant.user?.name ??
                                            __('Unknown')}
                                    </p>
                                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                                        {__(
                                            participantRoleLabels[
                                                participant.role
                                            ] ?? participant.role,
                                        )}
                                        <CheckInNote
                                            checkIn={participant.check_in_time}
                                        />
                                    </p>
                                </div>
                                <AttendanceBadge
                                    status={participant.attendance_status}
                                />
                                {mayManage && (
                                    <RowMenu
                                        actions={attendanceActions(
                                            participant.attendance_status,
                                            (status) =>
                                                markAttendance(
                                                    participant,
                                                    status,
                                                ),
                                        )}
                                        onEdit={() =>
                                            manager.openEdit(participant)
                                        }
                                        onDelete={() =>
                                            manager.requestDelete(participant)
                                        }
                                        deleteLabel={__('Remove')}
                                    />
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <RecordFormDialog
                open={manager.isFormOpen}
                onClose={manager.closeForm}
                title={
                    manager.isEditing
                        ? __('Edit Participant')
                        : __('Invite Staff')
                }
                description={__(
                    'Their role in the meeting and whether they attended.',
                )}
                processing={form.processing}
                onSubmit={manager.submit}
                submitLabel={manager.isEditing ? __('Save') : __('Invite')}
            >
                {!manager.isEditing && (
                    <FormField
                        id="participant-person"
                        label={__('Person')}
                        error={form.errors.user_id}
                    >
                        <PersonCombobox
                            id="participant-person"
                            people={candidates}
                            value={form.data.user_id}
                            onChange={(value) => form.setData('user_id', value)}
                        />
                    </FormField>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="participant-role"
                        label={__('Role')}
                        error={form.errors.role}
                    >
                        <EnumSelect
                            id="participant-role"
                            value={form.data.role}
                            labels={participantRoleLabels}
                            onChange={(value) => form.setData('role', value)}
                        />
                    </FormField>
                    <FormField
                        id="participant-attendance"
                        label={__('Attendance')}
                        error={form.errors.attendance_status}
                    >
                        <EnumSelect
                            id="participant-attendance"
                            value={form.data.attendance_status}
                            labels={attendanceLabels}
                            onChange={(value) =>
                                form.setData('attendance_status', value)
                            }
                        />
                    </FormField>
                </div>
                <AttendanceTimes
                    prefix="participant"
                    checkIn={form.data.check_in_time}
                    checkOut={form.data.check_out_time}
                    errors={form.errors}
                    onChange={(field, value) => form.setData(field, value)}
                />
                <FormField
                    id="participant-notes"
                    label={__('Notes')}
                    error={form.errors.notes}
                    optional
                >
                    <Textarea
                        id="participant-notes"
                        rows={2}
                        value={form.data.notes}
                        onChange={(e) => form.setData('notes', e.target.value)}
                    />
                </FormField>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Remove Participant')}
                description={__('Remove :name from the meeting?', {
                    name: manager.deleting?.user?.name ?? '',
                })}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

type GuestForm = {
    meeting_id: string;
    name: string;
    institution: string;
    email: string;
    phone: string;
    role: MeetingGuestRole;
    attendance_status: MeetingAttendanceStatus;
    check_in_time: string;
    check_out_time: string;
};

/** Guests from outside the faculty, with their contact details. */
export function ExternalParticipantsCard({
    meetingId,
    guests,
    mayManage,
}: {
    meetingId: string;
    guests: MeetingExternalParticipant[];
    mayManage: boolean;
}) {
    const form = useForm<GuestForm>({
        meeting_id: meetingId,
        name: '',
        institution: '',
        email: '',
        phone: '',
        role: 'guest',
        attendance_status: 'invited',
        check_in_time: '',
        check_out_time: '',
    });
    const manager = useRecordManager<GuestForm, MeetingExternalParticipant>({
        form,
        storeUrl: guestStore.url(),
        updateUrl: (id) => guestUpdate.url(String(id)),
        destroyUrl: (id) => guestDestroy.url(String(id)),
        multipart: false,
        toFormData: (guest) => ({
            meeting_id: meetingId,
            name: guest.name,
            institution: guest.institution ?? '',
            email: guest.email ?? '',
            phone: guest.phone ?? '',
            role: guest.role,
            attendance_status: guest.attendance_status,
            check_in_time: toDateTimeInput(guest.check_in_time),
            check_out_time: toDateTimeInput(guest.check_out_time),
        }),
    });

    function markAttendance(
        guest: MeetingExternalParticipant,
        status: MeetingAttendanceStatus,
    ): void {
        router.patch(
            guestUpdate.url(guest.id),
            {
                name: guest.name,
                institution: guest.institution,
                email: guest.email,
                phone: guest.phone,
                role: guest.role,
                attendance_status: status,
                check_in_time:
                    status === 'attended'
                        ? (guest.check_in_time ?? nowStamp())
                        : guest.check_in_time,
                check_out_time: guest.check_out_time,
            },
            { preserveScroll: true },
        );
    }

    return (
        <>
            <SectionCard
                title={__('External Participants (:count)', {
                    count: guests.length,
                })}
                icon={<UserRound className="size-4" />}
                flush
                action={
                    mayManage && (
                        <AddButton
                            label={__('Add')}
                            icon={<UserPlus className="size-3.5" />}
                            onClick={manager.openCreate}
                        />
                    )
                }
            >
                {guests.length === 0 ? (
                    <SectionEmptyNote>
                        {__('No external participants.')}
                    </SectionEmptyNote>
                ) : (
                    <ul className="divide-y">
                        {guests.map((guest) => (
                            <li
                                key={guest.id}
                                className="flex items-start gap-3 px-6 py-3"
                            >
                                <div className="min-w-0 flex-1 space-y-0.5">
                                    <p className="truncate text-sm font-medium text-foreground">
                                        {guest.name}
                                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                                            {__(
                                                guestRoleLabels[guest.role] ??
                                                    guest.role,
                                            )}
                                        </span>
                                    </p>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                                        {guest.institution && (
                                            <span className="inline-flex items-center gap-1">
                                                <Building2 className="size-3" />
                                                {guest.institution}
                                            </span>
                                        )}
                                        {guest.email && (
                                            <a
                                                href={`mailto:${guest.email}`}
                                                className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
                                            >
                                                <Mail className="size-3" />
                                                {guest.email}
                                            </a>
                                        )}
                                        {guest.phone && (
                                            <span className="inline-flex items-center gap-1">
                                                <Phone className="size-3" />
                                                {guest.phone}
                                            </span>
                                        )}
                                        <CheckInNote
                                            checkIn={guest.check_in_time}
                                        />
                                    </div>
                                </div>
                                <AttendanceBadge
                                    status={guest.attendance_status}
                                />
                                {mayManage && (
                                    <RowMenu
                                        actions={attendanceActions(
                                            guest.attendance_status,
                                            (status) =>
                                                markAttendance(guest, status),
                                        )}
                                        onEdit={() => manager.openEdit(guest)}
                                        onDelete={() =>
                                            manager.requestDelete(guest)
                                        }
                                        deleteLabel={__('Remove')}
                                    />
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <RecordFormDialog
                open={manager.isFormOpen}
                onClose={manager.closeForm}
                title={
                    manager.isEditing
                        ? __('Edit External Participant')
                        : __('Add External Participant')
                }
                description={__(
                    'A guest from outside the faculty and how to reach them.',
                )}
                processing={form.processing}
                onSubmit={manager.submit}
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="guest-name"
                        label={__('Name')}
                        error={form.errors.name}
                    >
                        <Input
                            id="guest-name"
                            value={form.data.name}
                            maxLength={255}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            required
                        />
                    </FormField>
                    <FormField
                        id="guest-institution"
                        label={__('Institution')}
                        error={form.errors.institution}
                        optional
                    >
                        <Input
                            id="guest-institution"
                            value={form.data.institution}
                            maxLength={255}
                            onChange={(e) =>
                                form.setData('institution', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="guest-email"
                        label={__('Email')}
                        error={form.errors.email}
                        optional
                    >
                        <Input
                            id="guest-email"
                            type="email"
                            value={form.data.email}
                            maxLength={255}
                            onChange={(e) =>
                                form.setData('email', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="guest-phone"
                        label={__('Phone')}
                        error={form.errors.phone}
                        optional
                    >
                        <Input
                            id="guest-phone"
                            value={form.data.phone}
                            maxLength={50}
                            onChange={(e) =>
                                form.setData('phone', e.target.value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="guest-role"
                        label={__('Role')}
                        error={form.errors.role}
                    >
                        <EnumSelect
                            id="guest-role"
                            value={form.data.role}
                            labels={guestRoleLabels}
                            onChange={(value) => form.setData('role', value)}
                        />
                    </FormField>
                    <FormField
                        id="guest-attendance"
                        label={__('Attendance')}
                        error={form.errors.attendance_status}
                    >
                        <EnumSelect
                            id="guest-attendance"
                            value={form.data.attendance_status}
                            labels={attendanceLabels}
                            onChange={(value) =>
                                form.setData('attendance_status', value)
                            }
                        />
                    </FormField>
                </div>
                <AttendanceTimes
                    prefix="guest"
                    checkIn={form.data.check_in_time}
                    checkOut={form.data.check_out_time}
                    errors={form.errors}
                    onChange={(field, value) => form.setData(field, value)}
                />
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Remove External Participant')}
                description={__('Remove :name from the meeting?', {
                    name: manager.deleting?.name ?? '',
                })}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

export { EnumSelect };

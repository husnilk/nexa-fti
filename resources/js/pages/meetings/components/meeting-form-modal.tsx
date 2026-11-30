import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import MeetingController from '@/actions/App/Http/Controllers/MeetingController';
import InputError from '@/components/input-error';
import { SegmentedControl } from '@/components/management-ui';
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import {
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import type {
    Meeting,
    MeetingCommitteeOption,
    MeetingEmployee,
    MeetingRoomOption,
    MeetingStatus,
    MeetingType,
} from '@/types';
import {
    keysOf,
    meetingStatusLabels,
    meetingTypeLabels,
    OptionalEmployeePicker,
    shortTime,
} from './meeting-utils';

const NO_CHOICE = 'none';

export type MeetingFormOptions = {
    employees: MeetingEmployee[];
    rooms: MeetingRoomOption[];
    committees: MeetingCommitteeOption[];
};

/**
 * Add or edit a meeting: when and where it happens, who leads it and its
 * agenda. The room and online link fields follow the meeting type. Mount with
 * a fresh `key` per open.
 */
export function MeetingFormModal({
    open,
    onOpenChange,
    meeting,
    options,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    meeting: Meeting | null;
    options: MeetingFormOptions;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        title: meeting?.title ?? '',
        committee_id: meeting?.committee_id ?? '',
        meeting_type: (meeting?.meeting_type ?? 'offline') as MeetingType,
        meeting_date: meeting ? dateOf(meeting.meeting_date) : todayString(),
        start_time: meeting ? shortTime(meeting.start_time) : '09:00',
        end_time: meeting ? shortTime(meeting.end_time) : '10:00',
        room_id: meeting?.room_id ?? '',
        online_platform: meeting?.online_platform ?? '',
        online_link: meeting?.online_link ?? '',
        organizer_id: meeting?.organizer_id ?? '',
        chairman_id: meeting?.chairman_id ?? '',
        status: (meeting?.status ?? 'scheduled') as MeetingStatus,
        is_confidential: meeting?.is_confidential ?? false,
        agenda: meeting?.agenda ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const visitOptions = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (meeting) {
            patch(MeetingController.update.url(meeting.id), visitOptions);
        } else {
            post(MeetingController.store.url(), visitOptions);
        }
    }

    const hasRoom = data.meeting_type !== 'online';
    const hasLink = data.meeting_type !== 'offline';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {meeting ? __('Edit Meeting') : __('Add Meeting')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'When and where the meeting takes place, who leads it and what will be discussed.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="meeting-title">{__('Title')}</Label>
                        <Input
                            id="meeting-title"
                            value={data.title}
                            maxLength={255}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder={__('e.g. Curriculum review meeting')}
                            required
                        />
                        <InputError message={errors.title} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="meeting-date">{__('Date')}</Label>
                            <Input
                                id="meeting-date"
                                type="date"
                                value={data.meeting_date}
                                onChange={(e) =>
                                    setData('meeting_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.meeting_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="meeting-start">
                                {__('Start Time')}
                            </Label>
                            <Input
                                id="meeting-start"
                                type="time"
                                value={data.start_time}
                                onChange={(e) =>
                                    setData('start_time', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.start_time} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="meeting-end">
                                {__('End Time')}
                            </Label>
                            <Input
                                id="meeting-end"
                                type="time"
                                value={data.end_time}
                                onChange={(e) =>
                                    setData('end_time', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.end_time} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label>{__('Meeting Type')}</Label>
                        <SegmentedControl<MeetingType>
                            value={data.meeting_type}
                            onChange={(value) => setData('meeting_type', value)}
                            options={keysOf(meetingTypeLabels).map((type) => ({
                                value: type,
                                label: __(meetingTypeLabels[type]),
                            }))}
                        />
                        <InputError message={errors.meeting_type} />
                    </div>

                    {hasRoom && (
                        <div className="grid gap-2">
                            <Label htmlFor="meeting-room">{__('Room')}</Label>
                            <Select
                                value={data.room_id || NO_CHOICE}
                                onValueChange={(value) =>
                                    setData(
                                        'room_id',
                                        value === NO_CHOICE ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger id="meeting-room">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NO_CHOICE}>
                                        {__('No room yet')}
                                    </SelectItem>
                                    {options.rooms.map((room) => (
                                        <SelectItem
                                            key={room.id}
                                            value={room.id}
                                        >
                                            {room.name}
                                            <span className="font-mono text-xs text-muted-foreground">
                                                {room.code}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.room_id} />
                        </div>
                    )}

                    {hasLink && (
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="meeting-platform">
                                    {__('Online Platform')}
                                </Label>
                                <Input
                                    id="meeting-platform"
                                    value={data.online_platform}
                                    maxLength={255}
                                    onChange={(e) =>
                                        setData(
                                            'online_platform',
                                            e.target.value,
                                        )
                                    }
                                    placeholder={__('e.g. Zoom, Google Meet')}
                                />
                                <InputError message={errors.online_platform} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="meeting-link">
                                    {__('Meeting Link')}
                                </Label>
                                <Input
                                    id="meeting-link"
                                    type="url"
                                    value={data.online_link}
                                    maxLength={255}
                                    onChange={(e) =>
                                        setData('online_link', e.target.value)
                                    }
                                    placeholder="https://"
                                />
                                <InputError message={errors.online_link} />
                            </div>
                        </div>
                    )}

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="meeting-organizer">
                                {__('Organizer')}
                            </Label>
                            <OptionalEmployeePicker
                                id="meeting-organizer"
                                employees={options.employees}
                                value={data.organizer_id}
                                onChange={(value) =>
                                    setData('organizer_id', value)
                                }
                            />
                            <InputError message={errors.organizer_id} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="meeting-chairman">
                                {__('Chairperson')}
                            </Label>
                            <OptionalEmployeePicker
                                id="meeting-chairman"
                                employees={options.employees}
                                value={data.chairman_id}
                                onChange={(value) =>
                                    setData('chairman_id', value)
                                }
                            />
                            <InputError message={errors.chairman_id} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="meeting-committee">
                                {__('Committee')}
                            </Label>
                            <Select
                                value={data.committee_id || NO_CHOICE}
                                onValueChange={(value) =>
                                    setData(
                                        'committee_id',
                                        value === NO_CHOICE ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger id="meeting-committee">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NO_CHOICE}>
                                        {__('Not a committee meeting')}
                                    </SelectItem>
                                    {options.committees.map((committee) => (
                                        <SelectItem
                                            key={committee.id}
                                            value={committee.id}
                                        >
                                            <span className="line-clamp-1">
                                                {committee.name}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.committee_id} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="meeting-status">
                                {__('Status')}
                            </Label>
                            <Select
                                value={data.status}
                                onValueChange={(value) =>
                                    setData('status', value as MeetingStatus)
                                }
                            >
                                <SelectTrigger id="meeting-status">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {keysOf(meetingStatusLabels).map(
                                        (status) => (
                                            <SelectItem
                                                key={status}
                                                value={status}
                                            >
                                                {__(
                                                    meetingStatusLabels[status],
                                                )}
                                            </SelectItem>
                                        ),
                                    )}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.status} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="meeting-agenda">{__('Agenda')}</Label>
                        <Textarea
                            id="meeting-agenda"
                            rows={4}
                            value={data.agenda}
                            onChange={(e) => setData('agenda', e.target.value)}
                            placeholder={__('Topics to be discussed...')}
                        />
                        <InputError message={errors.agenda} />
                    </div>

                    <div className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
                        <div className="space-y-0.5">
                            <Label htmlFor="meeting-confidential">
                                {__('Confidential')}
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Marks the meeting and its minutes as confidential.',
                                )}
                            </p>
                        </div>
                        <Switch
                            id="meeting-confidential"
                            checked={data.is_confidential}
                            onCheckedChange={(checked) =>
                                setData('is_confidential', checked)
                            }
                        />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            disabled={processing}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {__('Save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

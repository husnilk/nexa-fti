import { useForm, usePage } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import EventController from '@/actions/App/Http/Controllers/EventController';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import {
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import type {
    AcademicPerson,
    Auth,
    DeliveryMode,
    Event,
    EventStatus,
    EventType,
} from '@/types';
import {
    deliveryModeLabels,
    deliveryModes,
    eventStatusLabels,
    eventStatuses,
    eventTypeLabels,
    eventTypes,
    timeOfDay,
} from './event-utils';

/** A stored datetime as the value of a `datetime-local` input. */
function toDateTimeInput(value: string | null): string {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    const pad = (part: number) => String(part).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A label, a control and its validation error. */
function Field({
    id,
    label,
    error,
    hint,
    children,
}: {
    id?: string;
    label: ReactNode;
    error?: string;
    hint?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            {children}
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            <InputError message={error} />
        </div>
    );
}

/**
 * Add or edit an event: what it is, when and where it happens, and who
 * organizes it. Mount with a fresh `key` per open.
 */
export function EventFormModal({
    open,
    onOpenChange,
    event,
    organizers,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    event: Event | null;
    organizers: AcademicPerson[];
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const defaultOrganizer = organizers.some(
        (person) => person.id === auth.user?.id,
    )
        ? String(auth.user?.id)
        : '';

    const { data, setData, post, patch, processing, errors } = useForm({
        title: event?.title ?? '',
        slug: event?.slug ?? '',
        event_type: (event?.event_type ?? 'seminar') as EventType,
        status: (event?.status ?? 'draft') as EventStatus,
        delivery_mode: (event?.delivery_mode ?? 'offline') as DeliveryMode,
        start_date: event ? dateOf(event.start_date) : todayString(),
        end_date: event ? dateOf(event.end_date) : todayString(),
        start_time: timeOfDay(event?.start_time ?? null),
        end_time: timeOfDay(event?.end_time ?? null),
        venue: event?.venue ?? '',
        online_platform: event?.online_platform ?? '',
        online_link: event?.online_link ?? '',
        quota: event?.quota != null ? String(event.quota) : '',
        registration_deadline: toDateTimeInput(
            event?.registration_deadline ?? null,
        ),
        created_by: event?.created_by_id ?? defaultOrganizer,
        banner_image: event?.banner_image ?? '',
        description: event?.description ?? '',
        objectives: event?.objectives ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (event) {
            patch(EventController.update.url(event.id), options);
        } else {
            post(EventController.store.url(), options);
        }
    }

    const isOnsite = data.delivery_mode !== 'online';
    const isOnline = data.delivery_mode !== 'offline';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {event ? __('Edit Event') : __('Add Event')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'What the event is, when and where it happens, and who organizes it.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <Field
                        id="event-title"
                        label={__('Event Title')}
                        error={errors.title}
                    >
                        <Input
                            id="event-title"
                            value={data.title}
                            maxLength={255}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder={__(
                                'e.g. Guest Lecture: AI Ethics in Education',
                            )}
                            required
                        />
                    </Field>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <Field
                            id="event-slug"
                            label={__('Event Code / Slug')}
                            error={errors.slug}
                            hint={__('Leave empty to make one from the title.')}
                        >
                            <Input
                                id="event-slug"
                                value={data.slug}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('slug', e.target.value)
                                }
                                placeholder={__('e.g. ai-ethics-2026')}
                            />
                        </Field>
                        <Field
                            id="event-organizer"
                            label={__('Organizer')}
                            error={errors.created_by}
                        >
                            <PersonCombobox
                                id="event-organizer"
                                people={organizers}
                                value={data.created_by}
                                onChange={(value) =>
                                    setData('created_by', value)
                                }
                            />
                        </Field>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <Field
                            id="event-type"
                            label={__('Event Type')}
                            error={errors.event_type}
                        >
                            <Select
                                value={data.event_type}
                                onValueChange={(value) =>
                                    setData('event_type', value as EventType)
                                }
                            >
                                <SelectTrigger id="event-type">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {eventTypes.map((type) => (
                                        <SelectItem key={type} value={type}>
                                            {__(eventTypeLabels[type])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Field>
                        <Field
                            id="event-status"
                            label={__('Status')}
                            error={errors.status}
                        >
                            <Select
                                value={data.status}
                                onValueChange={(value) =>
                                    setData('status', value as EventStatus)
                                }
                            >
                                <SelectTrigger id="event-status">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {eventStatuses.map((status) => (
                                        <SelectItem key={status} value={status}>
                                            {__(eventStatusLabels[status])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Field>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <Field
                            id="event-start-date"
                            label={__('Start Date')}
                            error={errors.start_date}
                        >
                            <Input
                                id="event-start-date"
                                type="date"
                                value={data.start_date}
                                onChange={(e) =>
                                    setData('start_date', e.target.value)
                                }
                                required
                            />
                        </Field>
                        <Field
                            id="event-end-date"
                            label={__('End Date')}
                            error={errors.end_date}
                        >
                            <Input
                                id="event-end-date"
                                type="date"
                                min={data.start_date}
                                value={data.end_date}
                                onChange={(e) =>
                                    setData('end_date', e.target.value)
                                }
                                required
                            />
                        </Field>
                        <Field
                            id="event-start-time"
                            label={__('Start Time')}
                            error={errors.start_time}
                        >
                            <Input
                                id="event-start-time"
                                type="time"
                                value={data.start_time}
                                onChange={(e) =>
                                    setData('start_time', e.target.value)
                                }
                            />
                        </Field>
                        <Field
                            id="event-end-time"
                            label={__('End Time')}
                            error={errors.end_time}
                        >
                            <Input
                                id="event-end-time"
                                type="time"
                                value={data.end_time}
                                onChange={(e) =>
                                    setData('end_time', e.target.value)
                                }
                            />
                        </Field>
                    </div>

                    <div className="space-y-6 rounded-lg border bg-muted/30 p-4">
                        <div className="grid gap-2">
                            <Label>{__('Delivery Mode')}</Label>
                            <SegmentedControl<DeliveryMode>
                                value={data.delivery_mode}
                                onChange={(value) =>
                                    setData('delivery_mode', value)
                                }
                                options={deliveryModes.map((mode) => ({
                                    value: mode,
                                    label: __(deliveryModeLabels[mode]),
                                }))}
                            />
                            <InputError message={errors.delivery_mode} />
                        </div>

                        {isOnsite && (
                            <Field
                                id="event-venue"
                                label={__('Venue')}
                                error={errors.venue}
                            >
                                <Input
                                    id="event-venue"
                                    value={data.venue}
                                    maxLength={255}
                                    onChange={(e) =>
                                        setData('venue', e.target.value)
                                    }
                                    placeholder={__('e.g. Main Auditorium')}
                                />
                            </Field>
                        )}

                        {isOnline && (
                            <div className="grid gap-6 sm:grid-cols-2">
                                <Field
                                    id="event-platform"
                                    label={__('Platform')}
                                    error={errors.online_platform}
                                >
                                    <Input
                                        id="event-platform"
                                        value={data.online_platform}
                                        maxLength={255}
                                        onChange={(e) =>
                                            setData(
                                                'online_platform',
                                                e.target.value,
                                            )
                                        }
                                        placeholder={__('e.g. Zoom')}
                                    />
                                </Field>
                                <Field
                                    id="event-link"
                                    label={__('Meeting Link')}
                                    error={errors.online_link}
                                >
                                    <Input
                                        id="event-link"
                                        type="url"
                                        value={data.online_link}
                                        maxLength={255}
                                        onChange={(e) =>
                                            setData(
                                                'online_link',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="https://"
                                    />
                                </Field>
                            </div>
                        )}
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <Field
                            id="event-quota"
                            label={__('Quota')}
                            error={errors.quota}
                            hint={__('Leave empty for no limit.')}
                        >
                            <Input
                                id="event-quota"
                                type="number"
                                min={1}
                                value={data.quota}
                                onChange={(e) =>
                                    setData('quota', e.target.value)
                                }
                            />
                        </Field>
                        <Field
                            id="event-deadline"
                            label={__('Registration Deadline')}
                            error={errors.registration_deadline}
                        >
                            <Input
                                id="event-deadline"
                                type="datetime-local"
                                value={data.registration_deadline}
                                onChange={(e) =>
                                    setData(
                                        'registration_deadline',
                                        e.target.value,
                                    )
                                }
                            />
                        </Field>
                    </div>

                    <Field
                        id="event-banner"
                        label={__('Banner Image URL')}
                        error={errors.banner_image}
                    >
                        <Input
                            id="event-banner"
                            type="url"
                            value={data.banner_image}
                            maxLength={255}
                            onChange={(e) =>
                                setData('banner_image', e.target.value)
                            }
                            placeholder="https://"
                        />
                    </Field>

                    <Field
                        id="event-description"
                        label={__('Description')}
                        error={errors.description}
                    >
                        <Textarea
                            id="event-description"
                            rows={4}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                    </Field>

                    <Field
                        id="event-objectives"
                        label={__('Objectives & Outcomes')}
                        error={errors.objectives}
                    >
                        <Textarea
                            id="event-objectives"
                            rows={3}
                            value={data.objectives}
                            onChange={(e) =>
                                setData('objectives', e.target.value)
                            }
                        />
                    </Field>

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
                            disabled={processing || data.created_by === ''}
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

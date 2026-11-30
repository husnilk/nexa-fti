import { router, useForm } from '@inertiajs/react';
import {
    MoreHorizontal,
    Pencil,
    Save,
    Ticket,
    Trash2,
    UserPlus,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import EventRegistrationController from '@/actions/App/Http/Controllers/EventRegistrationController';
import InputError from '@/components/input-error';
import { SectionCard, tableHeadRowClass } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { PersonCombobox } from '@/pages/research/components/person-combobox';
import type {
    AcademicPerson,
    EventRegistration,
    RegistrationStatus,
} from '@/types';
import {
    formatDateTime,
    RegistrationStatusBadge,
    registrationStatusLabels,
    registrationStatuses,
} from './event-utils';

/**
 * Register a participant, or change a registration's attendance and notes.
 * Mount with a fresh `key` per open.
 */
function RegistrationFormModal({
    open,
    onOpenChange,
    eventId,
    registration,
    people,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    eventId: number;
    registration: EventRegistration | null;
    people: AcademicPerson[];
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        event_id: eventId,
        user_id: registration?.user_id ?? '',
        attendance_status: (registration?.attendance_status ??
            'registered') as RegistrationStatus,
        notes: registration?.notes ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (registration) {
            patch(
                EventRegistrationController.update.url(registration.id),
                options,
            );
        } else {
            post(EventRegistrationController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {registration
                                ? __('Edit Registration')
                                : __('Register Participant')}
                        </DialogTitle>
                        <DialogDescription>
                            {registration
                                ? __("Update :name's attendance.", {
                                      name: registration.user?.name ?? '',
                                  })
                                : __(
                                      'Registration, ticket and certificate numbers are issued automatically.',
                                  )}
                        </DialogDescription>
                    </DialogHeader>

                    {!registration && (
                        <div className="grid gap-2">
                            <Label htmlFor="registration-person">
                                {__('Participant')}
                            </Label>
                            <PersonCombobox
                                id="registration-person"
                                people={people}
                                value={data.user_id}
                                onChange={(value) => setData('user_id', value)}
                            />
                            <InputError message={errors.user_id} />
                        </div>
                    )}

                    <div className="grid gap-2">
                        <Label htmlFor="registration-status">
                            {__('Attendance Status')}
                        </Label>
                        <Select
                            value={data.attendance_status}
                            onValueChange={(value) =>
                                setData(
                                    'attendance_status',
                                    value as RegistrationStatus,
                                )
                            }
                        >
                            <SelectTrigger id="registration-status">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {registrationStatuses.map((status) => (
                                    <SelectItem key={status} value={status}>
                                        {__(registrationStatusLabels[status])}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <InputError message={errors.attendance_status} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="registration-notes">
                            {__('Notes')}
                        </Label>
                        <Textarea
                            id="registration-notes"
                            rows={3}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                        />
                        <InputError message={errors.notes} />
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
                            disabled={processing || data.user_id === ''}
                            className="cursor-pointer gap-2"
                        >
                            {registration ? (
                                <Save className="size-4" />
                            ) : (
                                <UserPlus className="size-4" />
                            )}
                            {registration ? __('Save') : __('Register')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/** The people registered for an event, managed through pop-ups. */
export function RegistrationsCard({
    eventId,
    quota,
    registrations,
    people,
    mayManage,
}: {
    eventId: number;
    quota: number | null;
    registrations: EventRegistration[];
    people: AcademicPerson[];
    mayManage: boolean;
}) {
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<EventRegistration | null>(null);
    const [removing, setRemoving] = useState<EventRegistration | null>(null);
    const [isRemoving, setIsRemoving] = useState(false);

    const registeredIds = new Set(registrations.map((item) => item.user_id));
    const candidates = people.filter((person) => !registeredIds.has(person.id));
    const taken = registrations.filter(
        (item) => item.attendance_status !== 'cancelled',
    ).length;
    const isFull = quota !== null && taken >= quota;

    function openForm(registration: EventRegistration | null): void {
        setEditing(registration);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmRemove(): void {
        if (!removing) {
            return;
        }

        router.delete(EventRegistrationController.destroy.url(removing.id), {
            preserveScroll: true,
            onStart: () => setIsRemoving(true),
            onFinish: () => {
                setIsRemoving(false);
                setRemoving(null);
            },
        });
    }

    return (
        <>
            <SectionCard
                title={
                    quota !== null
                        ? __('Participants (:taken / :quota)', {
                              taken,
                              quota,
                          })
                        : __('Participants (:count)', { count: taken })
                }
                icon={<Ticket className="size-4" />}
                flush
                action={
                    mayManage && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openForm(null)}
                            disabled={isFull}
                            title={isFull ? __('The event is full') : undefined}
                            className="cursor-pointer gap-1.5"
                        >
                            <UserPlus className="size-3.5" />
                            {__('Register')}
                        </Button>
                    )
                }
            >
                {registrations.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No one has registered yet.')}
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[720px] border-collapse text-left">
                            <thead>
                                <tr className={tableHeadRowClass}>
                                    <th className="px-6 py-3">
                                        {__('Participant')}
                                    </th>
                                    <th className="px-6 py-3">
                                        {__('Registration / Ticket')}
                                    </th>
                                    <th className="px-6 py-3">
                                        {__('Registered At')}
                                    </th>
                                    <th className="px-6 py-3">
                                        {__('Status')}
                                    </th>
                                    <th className="w-16 px-6 py-3">
                                        <span className="sr-only">
                                            {__('Actions')}
                                        </span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y text-sm">
                                {registrations.map((registration) => (
                                    <tr key={registration.id}>
                                        <td className="px-6 py-3">
                                            <p className="font-medium text-foreground">
                                                {registration.user?.name ??
                                                    __('Unknown')}
                                            </p>
                                            {registration.user?.email && (
                                                <p className="text-xs text-muted-foreground">
                                                    {registration.user.email}
                                                </p>
                                            )}
                                            {registration.notes && (
                                                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground italic">
                                                    {registration.notes}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-6 py-3 font-mono text-xs text-muted-foreground">
                                            <p>
                                                {
                                                    registration.registration_number
                                                }
                                            </p>
                                            <p>{registration.ticket_number}</p>
                                        </td>
                                        <td className="px-6 py-3 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatDateTime(
                                                registration.registered_at,
                                            )}
                                        </td>
                                        <td className="px-6 py-3">
                                            <RegistrationStatusBadge
                                                status={
                                                    registration.attendance_status
                                                }
                                            />
                                        </td>
                                        <td className="px-6 py-3 text-right">
                                            {mayManage && (
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        asChild
                                                    >
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label={__(
                                                                'Actions',
                                                            )}
                                                            className="size-8 cursor-pointer text-muted-foreground"
                                                        >
                                                            <MoreHorizontal className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="w-44"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                openForm(
                                                                    registration,
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Pencil className="size-4" />
                                                            {__('Edit')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                setRemoving(
                                                                    registration,
                                                                )
                                                            }
                                                            className="cursor-pointer text-destructive focus:text-destructive"
                                                        >
                                                            <Trash2 className="size-4" />
                                                            {__('Remove')}
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </SectionCard>

            <RegistrationFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                eventId={eventId}
                registration={editing}
                people={candidates}
            />

            <ConfirmDeleteDialog
                open={removing !== null}
                title={__('Remove Participant')}
                description={__(
                    'Remove :name from the participants? Their ticket and certificate numbers will be lost.',
                    { name: removing?.user?.name ?? '' },
                )}
                processing={isRemoving}
                onCancel={() => setRemoving(null)}
                onConfirm={confirmRemove}
            />
        </>
    );
}

import { useForm } from '@inertiajs/react';
import { Send } from 'lucide-react';
import type { FormEvent } from 'react';
import RoomUsageController from '@/actions/App/Http/Controllers/RoomUsageController';
import InputError from '@/components/input-error';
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
import type { BookableRoom } from '@/types';

/**
 * Request a booking for one of the public rooms. It waits for approval and is
 * refused if an approved booking already holds the room. Mount with a fresh
 * `key` per open.
 */
export function BookingFormModal({
    open,
    onOpenChange,
    rooms,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    rooms: BookableRoom[];
}) {
    const { data, setData, post, processing, errors } = useForm({
        room_id: '',
        start_time: '',
        end_time: '',
        purpose: '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(RoomUsageController.store.url(), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    const selectedRoom = rooms.find((room) => room.id === data.room_id);
    const isComplete =
        data.room_id !== '' &&
        data.start_time !== '' &&
        data.end_time !== '' &&
        data.purpose.trim() !== '';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>{__('Propose Usage')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Request a public room. The booking is confirmed once it is approved.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="booking-room">{__('Room')}</Label>
                        <Select
                            value={data.room_id}
                            onValueChange={(value) => setData('room_id', value)}
                        >
                            <SelectTrigger id="booking-room">
                                <SelectValue
                                    placeholder={__('Choose a room')}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                {rooms.map((room) => (
                                    <SelectItem key={room.id} value={room.id}>
                                        {room.name}
                                        <span className="ml-1 font-mono text-xs text-muted-foreground">
                                            {room.code}
                                        </span>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {selectedRoom && (
                            <p className="text-xs text-muted-foreground">
                                {[
                                    selectedRoom.building?.name,
                                    __(':count people', {
                                        count: selectedRoom.capacity,
                                    }),
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                        )}
                        <InputError message={errors.room_id} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="booking-start">
                                {__('Start Time')}
                            </Label>
                            <Input
                                id="booking-start"
                                type="datetime-local"
                                value={data.start_time}
                                onChange={(e) =>
                                    setData('start_time', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.start_time} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="booking-end">
                                {__('End Time')}
                            </Label>
                            <Input
                                id="booking-end"
                                type="datetime-local"
                                value={data.end_time}
                                min={data.start_time || undefined}
                                onChange={(e) =>
                                    setData('end_time', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.end_time} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="booking-purpose">{__('Purpose')}</Label>
                        <Textarea
                            id="booking-purpose"
                            rows={3}
                            maxLength={255}
                            value={data.purpose}
                            onChange={(e) => setData('purpose', e.target.value)}
                            placeholder={__(
                                'e.g. Thesis defense for the IS study program',
                            )}
                            required
                        />
                        <InputError message={errors.purpose} />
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
                            disabled={processing || !isComplete}
                            className="cursor-pointer gap-2"
                        >
                            <Send className="size-4" />
                            {__('Submit Request')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

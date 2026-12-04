import { useForm } from '@inertiajs/react';
import { Send } from 'lucide-react';
import type { FormEvent } from 'react';
import RoomMaintenanceRequestController from '@/actions/App/Http/Controllers/RoomMaintenanceRequestController';
import { CertificateFileField } from '@/components/certificate-file-field';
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

export type MaintenanceRoomOption = {
    id: string;
    name: string;
    code: string;
    building?: { id: string; name: string } | null;
};

/**
 * Report a problem with a room, optionally with a photo. Sent as a multipart
 * form so the photo can be uploaded. Mount with a fresh `key` per open.
 */
export function ReportIssueModal({
    open,
    onOpenChange,
    rooms,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    rooms: MaintenanceRoomOption[];
}) {
    const { data, setData, post, processing, errors } = useForm({
        room_id: '',
        issue_description: '',
        photo: null as File | null,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(RoomMaintenanceRequestController.store.url(), {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>{__('Report Issue')}</DialogTitle>
                        <DialogDescription>
                            {__(
                                'Tell the facilities team what is wrong with a room. You can follow its progress here.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="maintenance-room">{__('Room')}</Label>
                        <Select
                            value={data.room_id}
                            onValueChange={(value) => setData('room_id', value)}
                        >
                            <SelectTrigger id="maintenance-room">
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
                        <InputError message={errors.room_id} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="maintenance-issue">
                            {__('Issue Description')}
                        </Label>
                        <Textarea
                            id="maintenance-issue"
                            rows={4}
                            value={data.issue_description}
                            onChange={(e) =>
                                setData('issue_description', e.target.value)
                            }
                            placeholder={__(
                                'e.g. The projector does not turn on and the AC is leaking.',
                            )}
                            required
                        />
                        <InputError message={errors.issue_description} />
                    </div>

                    <CertificateFileField
                        id="maintenance-photo"
                        label={__('Photo')}
                        file={data.photo}
                        currentUrl={null}
                        onChange={(file) => setData('photo', file)}
                        accept="image/*"
                        hint={__('An image up to 5 MB.')}
                        error={errors.photo}
                    />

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
                            disabled={
                                processing ||
                                data.room_id === '' ||
                                data.issue_description.trim() === ''
                            }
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

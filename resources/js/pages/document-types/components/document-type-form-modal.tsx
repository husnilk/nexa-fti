import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import DocumentTypeController from '@/actions/App/Http/Controllers/DocumentTypeController';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import type { DocumentTypeRow } from '@/types';

/** Add or edit a document type. Mount with a fresh `key` per open. */
export function DocumentTypeFormModal({
    open,
    onOpenChange,
    documentType,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    documentType: DocumentTypeRow | null;
}) {
    const isEdit = documentType !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        name: documentType?.name ?? '',
        description: documentType?.description ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (documentType) {
            put(DocumentTypeController.update.url(documentType.id), options);
        } else {
            post(DocumentTypeController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Document Type')
                                : __('Add Document Type')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Categories documents are filed under, e.g. SOP, Decree or Report.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="document-type-name">{__('Name')}</Label>
                        <Input
                            id="document-type-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder={__(
                                'e.g. Standard Operating Procedure',
                            )}
                            maxLength={255}
                            autoFocus
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="document-type-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="document-type-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                        <InputError message={errors.description} />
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
                            disabled={processing || data.name.trim() === ''}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Document Type')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

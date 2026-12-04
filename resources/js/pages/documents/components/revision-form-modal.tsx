import { useForm } from '@inertiajs/react';
import { Upload } from 'lucide-react';
import type { FormEvent } from 'react';
import DocumentRevisionController from '@/actions/App/Http/Controllers/DocumentRevisionController';
import { CertificateFileField } from '@/components/certificate-file-field';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { __ } from '@/lib/i18n';
import { todayString } from '@/pages/employee-attendances/components/attendance-utils';
import { DocumentDateFields } from './document-date-fields';

/**
 * Upload a new revision of a document. It becomes the active revision and the
 * next revision number. Mount with a fresh `key` per open.
 */
export function RevisionFormModal({
    open,
    onOpenChange,
    documentId,
    nextRevisionNo,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    documentId: string;
    nextRevisionNo: number;
}) {
    const { data, setData, post, processing, errors } = useForm({
        document_id: documentId,
        file: null as File | null,
        revision_date: todayString(),
        doc_date: '',
        doc_month: '',
        doc_year: '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        post(DocumentRevisionController.store.url(), {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => onOpenChange(false),
        });
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {__('Upload Revision v:number', {
                                number: nextRevisionNo,
                            })}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'The new file becomes the active revision; earlier revisions stay in the history.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <CertificateFileField
                        id="revision-file"
                        label={__('File')}
                        file={data.file}
                        currentUrl={null}
                        onChange={(file) => setData('file', file)}
                        accept=""
                        hint={__('Any file up to 20 MB.')}
                        error={errors.file}
                        required
                    />

                    <DocumentDateFields
                        idPrefix="revision"
                        revisionDate={data.revision_date}
                        parts={data}
                        onRevisionDateChange={(value) =>
                            setData('revision_date', value)
                        }
                        onPartChange={(field, value) => setData(field, value)}
                        errors={errors}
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
                                data.file === null ||
                                data.revision_date === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Upload className="size-4" />
                            {__('Upload')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

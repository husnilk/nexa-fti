import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import DocumentController from '@/actions/App/Http/Controllers/DocumentController';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { __ } from '@/lib/i18n';
import { todayString } from '@/pages/employee-attendances/components/attendance-utils';
import type { DocumentFormOptions, ManagedDocument } from '@/types';
import { DocumentDateFields } from './document-date-fields';

/**
 * Add a document, optionally with its first file and whether to publish it
 * straight away, or edit an existing document's details (its status changes
 * through Publish and Archive, and files through revisions). Mount with a fresh
 * `key` per open.
 */
export function DocumentFormModal({
    open,
    onOpenChange,
    document,
    documentTypes,
    organizations,
}: DocumentFormOptions & {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    document: ManagedDocument | null;
}) {
    const isEdit = document !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        title: document?.title ?? '',
        document_no: document?.document_no ?? '',
        document_type_id: document ? String(document.document_type_id) : '',
        organisation_id: document?.organisation_id ?? '',
        publish_status: 'draft',
        file: null as File | null,
        revision_date: todayString(),
        doc_date: '',
        doc_month: '',
        doc_year: '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (document) {
            put(DocumentController.update.url(document.id), options);
        } else {
            post(DocumentController.store.url(), {
                ...options,
                forceFormData: true,
            });
        }
    }

    const isComplete =
        data.title.trim() !== '' &&
        data.document_type_id !== '' &&
        data.organisation_id !== '';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? __('Edit Document') : __('Add Document')}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? __(
                                      'Change the document details. Upload a revision to replace its file.',
                                  )
                                : __(
                                      'Register an official document and, optionally, upload its first file.',
                                  )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="document-title">{__('Title')}</Label>
                        <Input
                            id="document-title"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder={__(
                                'e.g. Standard Operating Procedure for Thesis Defense',
                            )}
                            autoFocus
                            required
                        />
                        <InputError message={errors.title} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="document-number">
                                {__('Document Number')}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({__('optional')})
                                </span>
                            </Label>
                            <Input
                                id="document-number"
                                value={data.document_no}
                                onChange={(e) =>
                                    setData('document_no', e.target.value)
                                }
                                className="font-mono"
                            />
                            <InputError message={errors.document_no} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="document-type">
                                {__('Document Type')}
                            </Label>
                            <Select
                                value={data.document_type_id}
                                onValueChange={(value) =>
                                    setData('document_type_id', value)
                                }
                            >
                                <SelectTrigger id="document-type">
                                    <SelectValue
                                        placeholder={__('Select document type')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {documentTypes.map((type) => (
                                        <SelectItem
                                            key={type.id}
                                            value={String(type.id)}
                                        >
                                            {type.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.document_type_id} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="document-organization">
                                {__('Organization Unit')}
                            </Label>
                            <Select
                                value={data.organisation_id}
                                onValueChange={(value) =>
                                    setData('organisation_id', value)
                                }
                            >
                                <SelectTrigger id="document-organization">
                                    <SelectValue
                                        placeholder={__(
                                            'Select organization unit',
                                        )}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {organizations.map((organization) => (
                                        <SelectItem
                                            key={organization.id}
                                            value={organization.id}
                                        >
                                            {organization.name}
                                            <span className="ml-1 font-mono text-xs text-muted-foreground">
                                                {organization.code}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.organisation_id} />
                        </div>
                        {!isEdit && (
                            <div className="grid gap-2">
                                <Label htmlFor="document-status">
                                    {__('Status')}
                                </Label>
                                <Select
                                    value={data.publish_status}
                                    onValueChange={(value) =>
                                        setData('publish_status', value)
                                    }
                                >
                                    <SelectTrigger id="document-status">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="draft">
                                            {__('Draft')}
                                        </SelectItem>
                                        <SelectItem value="published">
                                            {__('Published')}
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.publish_status} />
                            </div>
                        )}
                    </div>

                    {!isEdit && (
                        <div className="space-y-6 border-t pt-6">
                            <CertificateFileField
                                id="document-file"
                                label={__('File')}
                                file={data.file}
                                currentUrl={null}
                                onChange={(file) => setData('file', file)}
                                accept=""
                                hint={__(
                                    'Any file up to 20 MB. You can also upload it later as a revision.',
                                )}
                                error={errors.file}
                            />
                            {data.file && (
                                <DocumentDateFields
                                    idPrefix="document"
                                    revisionDate={data.revision_date}
                                    parts={data}
                                    onRevisionDateChange={(value) =>
                                        setData('revision_date', value)
                                    }
                                    onPartChange={(field, value) =>
                                        setData(field, value)
                                    }
                                    errors={errors}
                                />
                            )}
                        </div>
                    )}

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
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Document')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

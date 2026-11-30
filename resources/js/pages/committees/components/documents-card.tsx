import { useForm } from '@inertiajs/react';
import {
    Download,
    FileText,
    FolderOpen,
    Pencil,
    Trash2,
    Upload,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import {
    destroy as documentDestroy,
    store as documentStore,
    update as documentUpdate,
} from '@/actions/App/Http/Controllers/CommitteeDocumentController';
import { SectionCard } from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { storageUrl } from '@/pages/employees/components/employee-utils';
import {
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import type { CommitteeDocument, CommitteeDocumentType } from '@/types';
import { documentTypeLabels, documentTypes, RowMenu } from './committee-utils';
import { useRecordDelete } from './use-record-delete';

/**
 * Upload a document, or rename, retype or replace one. Mount with a fresh
 * `key` per open.
 */
function DocumentFormModal({
    open,
    onOpenChange,
    committeeId,
    document,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    committeeId: string;
    document: CommitteeDocument | null;
}) {
    const { data, setData, transform, post, processing, errors } = useForm({
        committee_id: committeeId,
        title: document?.title ?? '',
        document_type: (document?.document_type ??
            'proposal') as CommitteeDocumentType,
        file: null as File | null,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => onOpenChange(false),
        };

        if (document) {
            // Files can only be sent with POST, so spoof the PUT method.
            transform((form) => ({ ...form, _method: 'put' }));
            post(documentUpdate.url(document.id), options);
        } else {
            transform((form) => form);
            post(documentStore.url(), options);
        }
    }

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={document ? __('Edit Document') : __('Upload Document')}
            description={__(
                'Proposals, terms of reference, reports and other committee files.',
            )}
            processing={processing}
            onSubmit={handleSubmit}
            submitLabel={document ? __('Save') : __('Upload')}
        >
            <FormField
                id="document-title"
                label={__('Title')}
                error={errors.title}
            >
                <Input
                    id="document-title"
                    value={data.title}
                    maxLength={255}
                    onChange={(e) => setData('title', e.target.value)}
                    required
                />
            </FormField>
            <FormField
                id="document-type"
                label={__('Document Type')}
                error={errors.document_type}
            >
                <Select
                    value={data.document_type}
                    onValueChange={(value) =>
                        setData('document_type', value as CommitteeDocumentType)
                    }
                >
                    <SelectTrigger id="document-type">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {documentTypes.map((type) => (
                            <SelectItem key={type} value={type}>
                                {__(documentTypeLabels[type])}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </FormField>
            <FormField
                id="document-file"
                label={document ? __('Replace File') : __('File')}
                error={errors.file}
                optional={document !== null}
            >
                <Input
                    id="document-file"
                    type="file"
                    onChange={(e) =>
                        setData('file', e.target.files?.[0] ?? null)
                    }
                    required={document === null}
                />
            </FormField>
        </RecordFormDialog>
    );
}

/** The committee's files, newest first, managed through pop-ups. */
export function DocumentsCard({
    committeeId,
    documents,
    mayManage,
}: {
    committeeId: string;
    documents: CommitteeDocument[];
    mayManage: boolean;
}) {
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<CommitteeDocument | null>(null);
    const { confirm, dialog } = useRecordDelete();

    function openForm(document: CommitteeDocument | null): void {
        setEditing(document);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    return (
        <>
            <SectionCard
                title={__('Documents (:count)', { count: documents.length })}
                icon={<FolderOpen className="size-4" />}
                flush
                action={
                    mayManage && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openForm(null)}
                            className="cursor-pointer gap-1.5"
                        >
                            <Upload className="size-3.5" />
                            {__('Upload')}
                        </Button>
                    )
                }
            >
                {documents.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No documents uploaded yet.')}
                    </p>
                ) : (
                    <ul className="divide-y">
                        {documents.map((document) => (
                            <li
                                key={document.id}
                                className="flex items-center gap-3 px-6 py-3"
                            >
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                    <FileText className="size-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <a
                                            href={storageUrl(
                                                document.file_path,
                                            )}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="truncate text-sm font-medium text-foreground hover:underline"
                                        >
                                            {document.title}
                                        </a>
                                        <Badge
                                            variant="outline"
                                            className="text-[11px] font-normal text-muted-foreground"
                                        >
                                            {__(
                                                documentTypeLabels[
                                                    document.document_type
                                                ] ?? document.document_type,
                                            )}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {formatAttendanceDate(
                                            document.uploaded_at,
                                        )}
                                        {document.uploaded_by &&
                                            ` · ${document.uploaded_by.name}`}
                                    </p>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    asChild
                                    className="size-8 text-muted-foreground"
                                >
                                    <a
                                        href={storageUrl(document.file_path)}
                                        download
                                        aria-label={__('Download')}
                                    >
                                        <Download className="size-4" />
                                    </a>
                                </Button>
                                {mayManage && (
                                    <RowMenu
                                        actions={[
                                            {
                                                label: __('Edit'),
                                                icon: (
                                                    <Pencil className="size-4" />
                                                ),
                                                onSelect: () =>
                                                    openForm(document),
                                            },
                                            {
                                                label: __('Delete'),
                                                icon: (
                                                    <Trash2 className="size-4" />
                                                ),
                                                destructive: true,
                                                onSelect: () =>
                                                    confirm({
                                                        url: documentDestroy.url(
                                                            document.id,
                                                        ),
                                                        title: __(
                                                            'Delete Document',
                                                        ),
                                                        description: __(
                                                            'Delete the document ":title" and its file? This cannot be undone.',
                                                            {
                                                                title: document.title,
                                                            },
                                                        ),
                                                    }),
                                            },
                                        ]}
                                    />
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <DocumentFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                committeeId={committeeId}
                document={editing}
            />

            {dialog}
        </>
    );
}

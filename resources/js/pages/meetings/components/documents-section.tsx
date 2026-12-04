import { useForm, usePage } from '@inertiajs/react';
import { Download, File, FileUp, Paperclip } from 'lucide-react';
import { SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { __ } from '@/lib/i18n';
import { storageUrl } from '@/pages/employees/components/employee-utils';
import {
    ConfirmDeleteDialog,
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import { useRecordManager } from '@/pages/employees/components/use-record-manager';
import {
    destroy as documentDestroy,
    store as documentStore,
    update as documentUpdate,
} from '@/routes/meeting-documents';
import type {
    Auth,
    MeetingDocument,
    MeetingDocumentType,
    MeetingEmployee,
} from '@/types';
import {
    documentTypeLabels,
    formatTimestamp,
    OptionalEmployeePicker,
} from './meeting-utils';
import { EnumSelect } from './participants-section';
import { AddButton, RowMenu, SectionEmptyNote } from './row-menu';

type DocumentForm = {
    meeting_id: string;
    title: string;
    document_type: MeetingDocumentType;
    uploaded_by: string;
    file: File | null;
};

/** Files kept with the meeting: slides, photos, recordings, attendance sheets. */
export function DocumentsSection({
    meetingId,
    documents,
    employees,
    mayManage,
}: {
    meetingId: string;
    documents: MeetingDocument[];
    employees: MeetingEmployee[];
    mayManage: boolean;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const currentEmployeeId = employees.some(
        (employee) => employee.id === auth.user?.id,
    )
        ? String(auth.user?.id)
        : '';

    const form = useForm<DocumentForm>({
        meeting_id: meetingId,
        title: '',
        document_type: 'presentation',
        uploaded_by: currentEmployeeId,
        file: null,
    });
    const manager = useRecordManager<DocumentForm, MeetingDocument>({
        form,
        storeUrl: documentStore.url(),
        updateUrl: (id) => documentUpdate.url(String(id)),
        destroyUrl: (id) => documentDestroy.url(String(id)),
        toFormData: (document) => ({
            meeting_id: meetingId,
            title: document.title,
            document_type: document.document_type,
            uploaded_by: document.uploaded_by_id ?? '',
            file: null,
        }),
    });

    return (
        <>
            <SectionCard
                title={__('Documents (:count)', { count: documents.length })}
                icon={<Paperclip className="size-4" />}
                flush
                action={
                    mayManage && (
                        <AddButton
                            label={__('Upload')}
                            icon={<FileUp className="size-3.5" />}
                            onClick={manager.openCreate}
                        />
                    )
                }
            >
                {documents.length === 0 ? (
                    <SectionEmptyNote>
                        {__('No documents uploaded yet.')}
                    </SectionEmptyNote>
                ) : (
                    <ul className="divide-y">
                        {documents.map((document) => (
                            <li
                                key={document.id}
                                className="flex items-center gap-3 px-6 py-3"
                            >
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                    <File className="size-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-foreground">
                                        {document.title}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {[
                                            __(
                                                documentTypeLabels[
                                                    document.document_type
                                                ] ?? document.document_type,
                                            ),
                                            document.uploaded_by?.name,
                                            formatTimestamp(
                                                document.uploaded_at,
                                            ),
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-8 text-muted-foreground"
                                    asChild
                                >
                                    <a
                                        href={storageUrl(document.file_path)}
                                        target="_blank"
                                        rel="noreferrer"
                                        title={__('Download Document')}
                                        aria-label={__('Download Document')}
                                    >
                                        <Download className="size-4" />
                                    </a>
                                </Button>
                                {mayManage && (
                                    <RowMenu
                                        onEdit={() =>
                                            manager.openEdit(document)
                                        }
                                        onDelete={() =>
                                            manager.requestDelete(document)
                                        }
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
                        ? __('Edit Document')
                        : __('Upload Document')
                }
                description={
                    manager.isEditing
                        ? __(
                              'Choose a new file only to replace the current one.',
                          )
                        : __('A file to keep with the meeting, up to 20 MB.')
                }
                processing={form.processing}
                onSubmit={manager.submit}
                submitLabel={manager.isEditing ? __('Save') : __('Upload')}
            >
                <FormField
                    id="document-title"
                    label={__('Title')}
                    error={form.errors.title}
                >
                    <Input
                        id="document-title"
                        value={form.data.title}
                        maxLength={255}
                        onChange={(e) => form.setData('title', e.target.value)}
                        required
                    />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="document-type"
                        label={__('Document Type')}
                        error={form.errors.document_type}
                    >
                        <EnumSelect
                            id="document-type"
                            value={form.data.document_type}
                            labels={documentTypeLabels}
                            onChange={(value) =>
                                form.setData('document_type', value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="document-uploader"
                        label={__('Uploaded By')}
                        error={form.errors.uploaded_by}
                    >
                        <OptionalEmployeePicker
                            id="document-uploader"
                            employees={employees}
                            value={form.data.uploaded_by}
                            onChange={(value) =>
                                form.setData('uploaded_by', value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="document-file"
                    label={__('File')}
                    error={form.errors.file}
                    optional={manager.isEditing}
                >
                    <Input
                        id="document-file"
                        type="file"
                        onChange={(e) =>
                            form.setData('file', e.target.files?.[0] ?? null)
                        }
                        required={!manager.isEditing}
                    />
                </FormField>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Delete Document')}
                description={__(
                    'Delete the document ":title" and its file? This cannot be undone.',
                    { title: manager.deleting?.title ?? '' },
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}

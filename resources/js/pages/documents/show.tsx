import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Archive,
    ArrowLeft,
    Building2,
    CircleCheck,
    Download,
    FileText,
    FolderOpen,
    Hash,
    History,
    Info,
    MoreHorizontal,
    Pencil,
    Trash2,
    Upload,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import DocumentController from '@/actions/App/Http/Controllers/DocumentController';
import DocumentRevisionController from '@/actions/App/Http/Controllers/DocumentRevisionController';
import {
    EmptyState,
    SectionCard,
    tableHeadRowClass,
} from '@/components/management-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as documentsIndex } from '@/routes/documents';
import type {
    Auth,
    DocumentFormOptions,
    DocumentRevision,
    ManagedDocument,
} from '@/types';
import { DocumentFormModal } from './components/document-form-modal';
import {
    DocumentStatusBadge,
    formatDateTime,
    formatDocDate,
} from './components/document-utils';
import { RevisionFormModal } from './components/revision-form-modal';

type PageProps = DocumentFormOptions & {
    auth: Auth;
    document: ManagedDocument;
};

/** A labelled value in the details card. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="space-y-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="text-sm text-foreground">{children}</dd>
        </div>
    );
}

export default function DocumentShow({
    document,
    documentTypes,
    organizations,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = can(auth, 'document.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [revisionOpen, setRevisionOpen] = useState(false);
    const [revisionKey, setRevisionKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletingRevision, setDeletingRevision] =
        useState<DocumentRevision | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const revisions = document.document_revisions ?? [];
    const active = revisions.find((revision) => revision.active);
    const nextRevisionNo =
        revisions.reduce(
            (max, revision) => Math.max(max, revision.revision_no),
            0,
        ) + 1;

    function changeStatus(action: 'publish' | 'archive'): void {
        router.post(
            DocumentController[action].url(document.id),
            {},
            { preserveScroll: true },
        );
    }

    function destroyDocument(): void {
        router.delete(DocumentController.destroy.url(document.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
        });
    }

    function destroyRevision(): void {
        if (!deletingRevision) {
            return;
        }

        router.delete(
            DocumentRevisionController.destroy.url(deletingRevision.id),
            {
                preserveScroll: true,
                onStart: () => setIsDeleting(true),
                onFinish: () => setIsDeleting(false),
                onSuccess: () => setDeletingRevision(null),
            },
        );
    }

    return (
        <>
            <Head title={document.title} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={documentsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Documents')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <FileText className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {document.title}
                            </h1>
                            <DocumentStatusBadge
                                status={document.publish_status}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            {document.document_no && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Hash className="size-3.5" />
                                    <span className="font-mono">
                                        {document.document_no}
                                    </span>
                                </span>
                            )}
                            {document.document_type && (
                                <span className="inline-flex items-center gap-1.5">
                                    <FolderOpen className="size-3.5" />
                                    {document.document_type.name}
                                </span>
                            )}
                            {document.organization && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Building2 className="size-3.5" />
                                    {document.organization.name}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {active?.file_url && (
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <a
                                    href={active.file_url}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <Download className="size-4" />
                                    {__('Download')}
                                </a>
                            </Button>
                        )}
                        {canManage && (
                            <>
                                {document.publish_status === 'published' ? (
                                    <Button
                                        variant="outline"
                                        onClick={() => changeStatus('archive')}
                                        className="cursor-pointer gap-2"
                                    >
                                        <Archive className="size-4" />
                                        {__('Archive')}
                                    </Button>
                                ) : (
                                    <Button
                                        variant="outline"
                                        onClick={() => changeStatus('publish')}
                                        className="cursor-pointer gap-2"
                                    >
                                        <CircleCheck className="size-4" />
                                        {__('Publish')}
                                    </Button>
                                )}
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setFormKey((key) => key + 1);
                                        setFormOpen(true);
                                    }}
                                    className="cursor-pointer gap-2"
                                >
                                    <Pencil className="size-4" />
                                    {__('Edit')}
                                </Button>
                                <Button
                                    onClick={() => {
                                        setRevisionKey((key) => key + 1);
                                        setRevisionOpen(true);
                                    }}
                                    className="cursor-pointer gap-2"
                                >
                                    <Upload className="size-4" />
                                    {__('Upload Revision')}
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => setDeleteOpen(true)}
                                    aria-label={__('Delete')}
                                    className="cursor-pointer text-destructive hover:text-destructive"
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="lg:col-span-2">
                        <SectionCard
                            title={__('Revision History')}
                            icon={<History className="size-4" />}
                            flush
                        >
                            {revisions.length === 0 ? (
                                <EmptyState
                                    icon={<Upload className="size-6" />}
                                    title={__('No revisions uploaded yet.')}
                                    description={
                                        canManage
                                            ? __(
                                                  'Upload the document file as its first revision.',
                                              )
                                            : undefined
                                    }
                                />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[620px] border-collapse text-left">
                                        <thead>
                                            <tr className={tableHeadRowClass}>
                                                <th className="w-20 px-6 py-3">
                                                    {__('Rev.')}
                                                </th>
                                                <th className="px-6 py-3">
                                                    {__('Revision Date')}
                                                </th>
                                                <th className="px-6 py-3">
                                                    {__('Document Date')}
                                                </th>
                                                <th className="px-6 py-3">
                                                    {__('Uploaded By')}
                                                </th>
                                                <th className="w-16 px-6 py-3">
                                                    <span className="sr-only">
                                                        {__('Actions')}
                                                    </span>
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y text-sm">
                                            {revisions.map((revision) => (
                                                <tr key={revision.id}>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-mono font-semibold text-foreground">
                                                                v
                                                                {
                                                                    revision.revision_no
                                                                }
                                                            </span>
                                                            {revision.active && (
                                                                <Badge className="font-medium">
                                                                    {__(
                                                                        'Active',
                                                                    )}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-foreground tabular-nums">
                                                        {formatAttendanceDate(
                                                            revision.revision_date,
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-muted-foreground">
                                                        {formatDocDate(
                                                            revision,
                                                        ) ?? '—'}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <p className="truncate text-foreground">
                                                            {revision
                                                                .uploaded_by
                                                                ?.name ??
                                                                __('Unknown')}
                                                        </p>
                                                        {revision.uploaded_at && (
                                                            <p className="text-xs text-muted-foreground tabular-nums">
                                                                {formatDateTime(
                                                                    revision.uploaded_at,
                                                                )}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center justify-end gap-1">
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
                                                                    {revision.file_url && (
                                                                        <DropdownMenuItem
                                                                            asChild
                                                                            className="cursor-pointer"
                                                                        >
                                                                            <a
                                                                                href={
                                                                                    revision.file_url
                                                                                }
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                            >
                                                                                <Download className="size-4" />
                                                                                {__(
                                                                                    'Download',
                                                                                )}
                                                                            </a>
                                                                        </DropdownMenuItem>
                                                                    )}
                                                                    {canManage && (
                                                                        <>
                                                                            <DropdownMenuSeparator />
                                                                            <DropdownMenuItem
                                                                                onSelect={() =>
                                                                                    setDeletingRevision(
                                                                                        revision,
                                                                                    )
                                                                                }
                                                                                className="cursor-pointer text-destructive focus:text-destructive"
                                                                            >
                                                                                <Trash2 className="size-4" />
                                                                                {__(
                                                                                    'Delete',
                                                                                )}
                                                                            </DropdownMenuItem>
                                                                        </>
                                                                    )}
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </SectionCard>
                    </div>

                    <SectionCard
                        title={__('Details')}
                        icon={<Info className="size-4" />}
                    >
                        <dl className="space-y-4">
                            <Detail label={__('Document Type')}>
                                {document.document_type?.name ?? '—'}
                            </Detail>
                            <Detail label={__('Organization Unit')}>
                                {document.organization ? (
                                    <>
                                        {document.organization.name}{' '}
                                        <span className="font-mono text-xs text-muted-foreground">
                                            ({document.organization.code})
                                        </span>
                                    </>
                                ) : (
                                    '—'
                                )}
                            </Detail>
                            <Detail label={__('Document Number')}>
                                {document.document_no ? (
                                    <span className="font-mono">
                                        {document.document_no}
                                    </span>
                                ) : (
                                    '—'
                                )}
                            </Detail>
                            <div className="space-y-4 border-t pt-4">
                                <Detail label={__('Published')}>
                                    {document.published_at ? (
                                        <>
                                            {document.published_by?.name ??
                                                __('Unknown')}
                                            <span className="block text-xs text-muted-foreground tabular-nums">
                                                {formatDateTime(
                                                    document.published_at,
                                                )}
                                            </span>
                                        </>
                                    ) : (
                                        <span className="text-muted-foreground">
                                            {__('Not published yet')}
                                        </span>
                                    )}
                                </Detail>
                                {document.archived_at && (
                                    <Detail label={__('Archived')}>
                                        {document.archived_by?.name ??
                                            __('Unknown')}
                                        <span className="block text-xs text-muted-foreground tabular-nums">
                                            {formatDateTime(
                                                document.archived_at,
                                            )}
                                        </span>
                                    </Detail>
                                )}
                            </div>
                        </dl>
                    </SectionCard>
                </div>
            </div>

            <DocumentFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                document={document}
                documentTypes={documentTypes}
                organizations={organizations}
            />

            <RevisionFormModal
                key={revisionKey}
                open={revisionOpen}
                onOpenChange={setRevisionOpen}
                documentId={document.id}
                nextRevisionNo={nextRevisionNo}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Document')}
                description={__(
                    'Delete ":title" and all its revision files? This cannot be undone.',
                    { title: document.title },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyDocument}
            />

            <ConfirmDeleteDialog
                open={deletingRevision !== null}
                title={__('Delete Revision')}
                description={__(
                    'Delete revision v:number and its file? If it is the active revision, the latest remaining one becomes active.',
                    { number: deletingRevision?.revision_no ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeletingRevision(null)}
                onConfirm={destroyRevision}
            />
        </>
    );
}

DocumentShow.layout = {
    breadcrumbs: [
        { title: __('Documents'), href: documentsIndex() },
        { title: __('Detail'), href: '' },
    ],
};

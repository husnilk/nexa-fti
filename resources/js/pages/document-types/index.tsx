import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, CircleOff, FileText, FolderCog, Plus } from 'lucide-react';
import { useState } from 'react';
import DocumentTypeController from '@/actions/App/Http/Controllers/DocumentTypeController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import { MasterDataRowActions } from '@/pages/employees/components/master-data-row-actions';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as documentTypesIndex } from '@/routes/document-types';
import { index as documentsIndex } from '@/routes/documents';
import type { Auth, DocumentTypeRow } from '@/types';
import { DocumentTypeFormModal } from './components/document-type-form-modal';

type PageProps = {
    auth: Auth;
    documentTypes: DocumentTypeRow[];
};

export default function DocumentTypeIndex({ documentTypes }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'document.manage');

    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<DocumentTypeRow | null>(null);
    const [deleting, setDeleting] = useState<DocumentTypeRow | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    const term = search.trim().toLowerCase();
    const visible = documentTypes.filter(
        (type) =>
            type.name.toLowerCase().includes(term) ||
            (type.description ?? '').toLowerCase().includes(term),
    );
    const documentCount = documentTypes.reduce(
        (sum, type) => sum + (type.documents_count ?? 0),
        0,
    );
    const unusedCount = documentTypes.filter(
        (type) => (type.documents_count ?? 0) === 0,
    ).length;
    const columnCount = mayManage ? 4 : 3;

    function openForm(type: DocumentTypeRow | null): void {
        setEditing(type);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function destroyType(): void {
        if (!deleting) {
            return;
        }

        router.delete(DocumentTypeController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setDeleteProcessing(true),
            onFinish: () => {
                setDeleteProcessing(false);
                setDeleting(null);
            },
        });
    }

    return (
        <>
            <Head title={__('Document Types')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('Document Types')}
                    description={__(
                        'Categories documents are filed under, e.g. SOP, Decree or Report.',
                    )}
                    icon={<FolderCog />}
                    actions={
                        mayManage && (
                            <Button
                                onClick={() => openForm(null)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Document Type')}
                            </Button>
                        )
                    }
                >
                    <Link
                        href={documentsIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Documents')}
                    </Link>
                </PageHeader>

                <StatGroup>
                    <Stat
                        label={__('Document Types')}
                        icon={<FolderCog className="size-5" />}
                        value={documentTypes.length}
                    />
                    <Stat
                        label={__('Documents')}
                        icon={<FileText className="size-5" />}
                        value={documentCount}
                        hint={__('Across all document types')}
                    />
                    <Stat
                        label={__('Not in Use')}
                        icon={<CircleOff className="size-5" />}
                        value={unusedCount}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__('Search name or description...')}
                        />
                    }
                    footer={
                        visible.length > 0 &&
                        __('Showing :count of :total document types', {
                            count: visible.length,
                            total: documentTypes.length,
                        })
                    }
                >
                    <table className="w-full min-w-[640px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Name')}</th>
                                <th className="px-6 py-3">
                                    {__('Description')}
                                </th>
                                <th className="w-32 px-6 py-3 text-right">
                                    {__('Documents')}
                                </th>
                                {mayManage && (
                                    <th className="w-16 px-6 py-3">
                                        <span className="sr-only">
                                            {__('Actions')}
                                        </span>
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {visible.length === 0 ? (
                                <tr>
                                    <td colSpan={columnCount}>
                                        {documentTypes.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <FolderCog className="size-6" />
                                                }
                                                title={__(
                                                    'No document types yet',
                                                )}
                                                description={__(
                                                    'Add the categories documents are filed under.',
                                                )}
                                                action={
                                                    mayManage && (
                                                        <Button
                                                            variant="outline"
                                                            onClick={() =>
                                                                openForm(null)
                                                            }
                                                            className="cursor-pointer gap-2"
                                                        >
                                                            <Plus className="size-4" />
                                                            {__(
                                                                'Add Document Type',
                                                            )}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <FolderCog className="size-6" />
                                                }
                                                title={__(
                                                    'No document types match your search',
                                                )}
                                            />
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                visible.map((type) => (
                                    <tr
                                        key={type.id}
                                        onClick={
                                            mayManage
                                                ? () => openForm(type)
                                                : undefined
                                        }
                                        className={
                                            mayManage ? tableRowClass : ''
                                        }
                                    >
                                        <td className="px-6 py-4 font-medium text-foreground">
                                            {type.name}
                                        </td>
                                        <td className="px-6 py-4 text-muted-foreground">
                                            <span className="line-clamp-2">
                                                {type.description || '—'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right font-mono text-foreground tabular-nums">
                                            {type.documents_count ?? 0}
                                        </td>
                                        {mayManage && (
                                            <td
                                                className="px-6 py-4"
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
                                            >
                                                <MasterDataRowActions
                                                    onEdit={() =>
                                                        openForm(type)
                                                    }
                                                    onDelete={() =>
                                                        setDeleting(type)
                                                    }
                                                    deleteBlockedReason={
                                                        (type.documents_count ??
                                                            0) > 0
                                                            ? __(
                                                                  'Used by documents',
                                                              )
                                                            : null
                                                    }
                                                />
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <DocumentTypeFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                documentType={editing}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Document Type')}
                description={__(
                    'Delete the document type ":name"? This cannot be undone.',
                    { name: deleting?.name ?? '' },
                )}
                processing={deleteProcessing}
                onCancel={() => setDeleting(null)}
                onConfirm={destroyType}
            />
        </>
    );
}

DocumentTypeIndex.layout = {
    breadcrumbs: [
        { title: __('Documents'), href: documentsIndex() },
        { title: __('Document Types'), href: documentTypesIndex() },
    ],
};

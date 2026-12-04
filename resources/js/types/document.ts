export type DocumentStatus = 'draft' | 'published' | 'archived';

export type DocumentTypeRow = {
    id: number;
    name: string;
    description: string | null;
    documents_count?: number;
};

export type DocumentRevision = {
    id: string;
    document_id: string;
    revision_no: number;
    revision_date: string;
    doc_date: number | null;
    doc_month: number | null;
    doc_year: number | null;
    active: boolean;
    file_path: string;
    file_url: string | null;
    uploaded_at: string | null;
    uploaded_by?: { id: string; name: string } | null;
};

export type ManagedDocument = {
    id: string;
    title: string;
    document_no: string | null;
    document_type_id: number;
    organisation_id: string;
    publish_status: DocumentStatus;
    published_at: string | null;
    archived_at: string | null;
    created_at: string;
    published_by?: { id: string; name: string } | null;
    archived_by?: { id: string; name: string } | null;
    document_type?: { id: number; name: string };
    organization?: { id: string; name: string; code: string };
    document_revisions?: DocumentRevision[];
    document_revisions_count?: number;
};

export type DocumentFormOptions = {
    documentTypes: { id: number; name: string }[];
    organizations: { id: string; name: string; code: string }[];
};

<?php

namespace App\Http\Controllers;

use App\Http\Requests\DocumentStoreRequest;
use App\Http\Requests\DocumentUpdateRequest;
use App\Models\Document;
use App\Models\DocumentRevision;
use App\Models\DocumentType;
use App\Models\Organization;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class DocumentController extends Controller
{
    /** The publish statuses a document can have, in the order the filter lists them. */
    private const STATUSES = ['draft', 'published', 'archived'];

    /**
     * Authorize user access for document management.
     */
    protected function authorizeAccess(Request $request, string $permission = 'document.view'): void
    {
        if (! $request->user()->can($permission) && ! $request->user()->hasRole('super-admin')) {
            abort(403, __('Unauthorized. Only users with :permission permission can perform this action.', ['permission' => $permission]));
        }
    }

    /**
     * Documents, newest first, searchable by title, number or type and
     * filterable by status and type, with each one's active revision.
     */
    public function index(Request $request): Response
    {
        $this->authorizeAccess($request, 'document.view');

        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';
        $type = (string) $request->query('type', '');

        $documents = Document::query()
            ->with([
                'documentType:id,name',
                'organization:id,name,code',
                'documentRevisions' => fn ($query) => $query->where('active', true),
            ])
            ->withCount('documentRevisions')
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('document_no', 'like', "%{$search}%")
                ->orWhereHas('documentType', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status !== '', fn (Builder $query) => $query->where('publish_status', $status))
            ->when($type !== '', fn (Builder $query) => $query->where('document_type_id', $type))
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        $counts = Document::query()
            ->selectRaw('publish_status, count(*) as total')
            ->groupBy('publish_status')
            ->pluck('total', 'publish_status');

        return Inertia::render('documents/index', [
            'documents' => $documents,
            'summary' => [
                'total' => (int) $counts->sum(),
                'published' => (int) $counts->get('published', 0),
                'draft' => (int) $counts->get('draft', 0),
                'archived' => (int) $counts->get('archived', 0),
            ],
            ...$this->formOptions(),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'type' => $type, 'per_page' => $perPage],
        ]);
    }

    public function store(DocumentStoreRequest $request): RedirectResponse
    {
        $this->authorizeAccess($request, 'document.manage');

        $isPublished = $request->publish_status === 'published';

        $document = Document::create([
            'title' => $request->title,
            'document_type_id' => $request->document_type_id,
            'organisation_id' => $request->organisation_id,
            'document_no' => $request->document_no,
            'publish_status' => $request->publish_status,
            'published_by' => $isPublished ? $request->user()->id : null,
            'published_by_id' => $isPublished ? $request->user()->id : null,
            'published_at' => $isPublished ? now() : null,
        ]);

        if ($request->hasFile('file')) {
            $path = $request->file('file')->store('documents', 'public');

            DocumentRevision::create([
                'document_id' => $document->id,
                'revision_no' => 1,
                'revision_date' => $request->revision_date ?? now()->toDateString(),
                'doc_date' => $request->doc_date,
                'doc_month' => $request->doc_month,
                'doc_year' => $request->doc_year,
                'active' => true,
                'file_path' => $path,
                'uploaded_by' => $request->user()->id,
                'uploaded_by_id' => $request->user()->id,
                'uploaded_at' => now(),
            ]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document created successfully.')]);

        return back();
    }

    /**
     * A document with its full revision history, newest first, and the options
     * the edit form needs.
     */
    public function show(Request $request, Document $document): Response
    {
        $this->authorizeAccess($request, 'document.view');

        return Inertia::render('documents/show', [
            'document' => $document->load([
                'documentType:id,name',
                'organization:id,name,code',
                'publishedBy:id,name',
                'archivedBy:id,name',
                'documentRevisions' => fn ($query) => $query->orderByDesc('revision_no'),
                'documentRevisions.uploadedBy:id,name',
            ]),
            ...$this->formOptions(),
        ]);
    }

    /**
     * Change a document's details. Its status only changes through publish and
     * archive, which record who did it and when.
     */
    public function update(DocumentUpdateRequest $request, Document $document): RedirectResponse
    {
        $this->authorizeAccess($request, 'document.manage');

        $document->update($request->safe()->only(['title', 'document_type_id', 'organisation_id', 'document_no']));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document updated successfully.')]);

        return back();
    }

    public function destroy(Request $request, Document $document): RedirectResponse
    {
        $this->authorizeAccess($request, 'document.manage');

        foreach ($document->documentRevisions as $revision) {
            if (Storage::disk('public')->exists($revision->file_path)) {
                Storage::disk('public')->delete($revision->file_path);
            }
        }

        $document->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document deleted successfully.')]);

        return redirect()->route('documents.index');
    }

    public function publish(Request $request, Document $document): RedirectResponse
    {
        $this->authorizeAccess($request, 'document.manage');

        $document->update([
            'publish_status' => 'published',
            'published_by' => $request->user()->id,
            'published_by_id' => $request->user()->id,
            'published_at' => now(),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document published successfully.')]);

        return back();
    }

    public function archive(Request $request, Document $document): RedirectResponse
    {
        $this->authorizeAccess($request, 'document.manage');

        $document->update([
            'publish_status' => 'archived',
            'archived_by' => $request->user()->id,
            'archived_by_id' => $request->user()->id,
            'archived_at' => now(),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document archived successfully.')]);

        return back();
    }

    /**
     * Document types and active organization units for the document form.
     *
     * @return array{documentTypes: Collection<int, DocumentType>, organizations: Collection<int, Organization>}
     */
    private function formOptions(): array
    {
        return [
            'documentTypes' => DocumentType::query()->orderBy('name')->get(['id', 'name']),
            'organizations' => Organization::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'code']),
        ];
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\DocumentTypeStoreRequest;
use App\Http\Requests\DocumentTypeUpdateRequest;
use App\Models\DocumentType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DocumentTypeController extends Controller
{
    /**
     * Authorize user access for document management.
     */
    protected function authorizeAccess(Request $request, string $permission = 'document.view'): void
    {
        if (! $request->user()->can($permission) && ! $request->user()->hasRole('super-admin')) {
            abort(403, __('Unauthorized.'));
        }
    }

    /**
     * Every document type with how many documents use it, so the page can tell
     * which ones are safe to delete.
     */
    public function index(Request $request): Response
    {
        $this->authorizeAccess($request, 'document.view');

        return Inertia::render('document-types/index', [
            'documentTypes' => DocumentType::query()
                ->withCount('documents')
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function store(DocumentTypeStoreRequest $request): RedirectResponse
    {
        $this->authorizeAccess($request, 'document.manage');

        DocumentType::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document type created successfully.')]);

        return back();
    }

    public function update(DocumentTypeUpdateRequest $request, DocumentType $documentType): RedirectResponse
    {
        $this->authorizeAccess($request, 'document.manage');

        $documentType->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document type updated successfully.')]);

        return back();
    }

    /** Delete a document type no document uses; one in use is refused. */
    public function destroy(Request $request, DocumentType $documentType): RedirectResponse
    {
        $this->authorizeAccess($request, 'document.manage');

        if ($documentType->documents()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This document type is used by documents and cannot be deleted.')]);

            return redirect()->route('document-types.index');
        }

        $documentType->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document type deleted successfully.')]);

        return redirect()->route('document-types.index');
    }
}

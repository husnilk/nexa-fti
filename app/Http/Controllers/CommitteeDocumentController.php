<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ActsAsEmployee;
use App\Http\Requests\CommitteeDocumentStoreRequest;
use App\Http\Requests\CommitteeDocumentUpdateRequest;
use App\Models\CommitteeDocument;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class CommitteeDocumentController extends Controller
{
    use ActsAsEmployee;

    /**
     * Upload a document, recorded against the signed-in employee.
     */
    public function store(CommitteeDocumentStoreRequest $request): RedirectResponse
    {
        $employeeId = $this->requireActingEmployeeId($request, 'file');

        CommitteeDocument::create([
            ...$request->safe()->except('file'),
            'file_path' => $request->file('file')->store('committee-documents', 'public'),
            'uploaded_by' => $employeeId,
            'uploaded_at' => now(),
            // Unused column left by the scaffolding that cannot be null.
            'uploaded_by_id' => 0,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document uploaded successfully.')]);

        return back();
    }

    /**
     * Rename or retype a document. A new file replaces the old one.
     */
    public function update(CommitteeDocumentUpdateRequest $request, CommitteeDocument $committeeDocument): RedirectResponse
    {
        $data = $request->safe()->except('file');

        if ($request->hasFile('file')) {
            Storage::disk('public')->delete($committeeDocument->file_path);

            $data['file_path'] = $request->file('file')->store('committee-documents', 'public');
            $data['uploaded_at'] = now();
        }

        $committeeDocument->update($data);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document updated successfully.')]);

        return back();
    }

    public function destroy(CommitteeDocument $committeeDocument): RedirectResponse
    {
        Storage::disk('public')->delete($committeeDocument->file_path);

        $committeeDocument->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document deleted successfully.')]);

        return back();
    }
}

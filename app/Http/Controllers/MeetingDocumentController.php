<?php

namespace App\Http\Controllers;

use App\Http\Requests\MeetingDocumentStoreRequest;
use App\Http\Requests\MeetingDocumentUpdateRequest;
use App\Models\MeetingDocument;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class MeetingDocumentController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:meeting.manage');
    }

    /**
     * Upload a document to the meeting's files.
     */
    public function store(MeetingDocumentStoreRequest $request): RedirectResponse
    {
        $data = $request->safe()->except('file');

        MeetingDocument::create([
            ...$data,
            'file_path' => $request->file('file')->store('meeting-documents', 'public'),
            'uploaded_at' => now(),
            'uploaded_by_id' => $data['uploaded_by'],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document uploaded successfully.')]);

        return back();
    }

    /**
     * Rename or reclassify a document, replacing its file when a new one is sent.
     */
    public function update(MeetingDocumentUpdateRequest $request, MeetingDocument $meetingDocument): RedirectResponse
    {
        $data = [
            ...$request->safe()->except('file'),
            'uploaded_by_id' => $request->validated('uploaded_by'),
        ];
        $previousPath = null;

        if ($request->hasFile('file')) {
            $previousPath = $meetingDocument->file_path;
            $data['file_path'] = $request->file('file')->store('meeting-documents', 'public');
            $data['uploaded_at'] = now();
        }

        $meetingDocument->update($data);

        if ($previousPath) {
            Storage::disk('public')->delete($previousPath);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document updated successfully.')]);

        return back();
    }

    public function destroy(MeetingDocument $meetingDocument): RedirectResponse
    {
        $meetingDocument->delete();

        if ($meetingDocument->file_path) {
            Storage::disk('public')->delete($meetingDocument->file_path);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Document deleted successfully.')]);

        return back();
    }
}

<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Http\Requests\PublicationAuthorStoreRequest;
use App\Http\Requests\PublicationAuthorUpdateRequest;
use App\Models\PublicationAuthor;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class PublicationAuthorController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:publication.manage');
    }

    public function store(PublicationAuthorStoreRequest $request): RedirectResponse
    {
        PublicationAuthor::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Author added successfully.')]);

        return back();
    }

    /**
     * Change an author's position and corresponding flag. Who the author is stays fixed.
     */
    public function update(PublicationAuthorUpdateRequest $request, PublicationAuthor $publicationAuthor): RedirectResponse
    {
        $publicationAuthor->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Author updated successfully.')]);

        return back();
    }

    public function destroy(PublicationAuthor $publicationAuthor): RedirectResponse
    {
        $publicationAuthor->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Author removed successfully.')]);

        return back();
    }
}

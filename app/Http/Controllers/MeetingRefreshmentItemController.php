<?php

namespace App\Http\Controllers;

use App\Http\Requests\MeetingRefreshmentItemStoreRequest;
use App\Http\Requests\MeetingRefreshmentItemUpdateRequest;
use App\Models\MeetingRefreshmentItem;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class MeetingRefreshmentItemController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:meeting.manage');
    }

    public function store(MeetingRefreshmentItemStoreRequest $request): RedirectResponse
    {
        MeetingRefreshmentItem::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Refreshment item added successfully.')]);

        return back();
    }

    public function update(MeetingRefreshmentItemUpdateRequest $request, MeetingRefreshmentItem $meetingRefreshmentItem): RedirectResponse
    {
        $meetingRefreshmentItem->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Refreshment item updated successfully.')]);

        return back();
    }

    public function destroy(MeetingRefreshmentItem $meetingRefreshmentItem): RedirectResponse
    {
        $meetingRefreshmentItem->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Refreshment item removed successfully.')]);

        return back();
    }
}

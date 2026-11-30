<?php

namespace App\Http\Controllers;

use App\Http\Requests\MeetingActionItemStoreRequest;
use App\Http\Requests\MeetingActionItemUpdateRequest;
use App\Models\MeetingActionItem;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class MeetingActionItemController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:meeting.manage');
    }

    public function store(MeetingActionItemStoreRequest $request): RedirectResponse
    {
        MeetingActionItem::create($this->actionData($request->validated()));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Action item added successfully.')]);

        return back();
    }

    public function update(MeetingActionItemUpdateRequest $request, MeetingActionItem $meetingActionItem): RedirectResponse
    {
        $meetingActionItem->update($this->actionData($request->validated()));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Action item updated successfully.')]);

        return back();
    }

    public function destroy(MeetingActionItem $meetingActionItem): RedirectResponse
    {
        $meetingActionItem->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Action item deleted successfully.')]);

        return back();
    }

    /**
     * Keep the legacy assignee copy column in step with the real one.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function actionData(array $data): array
    {
        return [...$data, 'assigned_to_id' => $data['assigned_to'] ?? ''];
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\MeetingRefreshmentRequestStoreRequest;
use App\Http\Requests\MeetingRefreshmentRequestUpdateRequest;
use App\Models\MeetingRefreshmentRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class MeetingRefreshmentRequestController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:meeting.manage');
    }

    public function store(MeetingRefreshmentRequestStoreRequest $request): RedirectResponse
    {
        MeetingRefreshmentRequest::create($this->requestData($request->validated(), $request->user()?->employee?->id));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Refreshment request created successfully.')]);

        return back();
    }

    public function update(MeetingRefreshmentRequestUpdateRequest $request, MeetingRefreshmentRequest $meetingRefreshmentRequest): RedirectResponse
    {
        $meetingRefreshmentRequest->update(
            $this->requestData($request->validated(), $request->user()?->employee?->id, $meetingRefreshmentRequest),
        );

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Refreshment request updated successfully.')]);

        return back();
    }

    /**
     * Delete a request together with its items.
     */
    public function destroy(MeetingRefreshmentRequest $meetingRefreshmentRequest): RedirectResponse
    {
        DB::transaction(function () use ($meetingRefreshmentRequest): void {
            $meetingRefreshmentRequest->meetingRefreshmentItems()->delete();
            $meetingRefreshmentRequest->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Refreshment request deleted successfully.')]);

        return back();
    }

    /**
     * Record who approved the request, and when, the first time it reaches an
     * approved state; clear that again when it goes back to draft, pending or
     * rejected. The legacy copy columns are kept in step.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function requestData(array $data, ?string $actingEmployeeId, ?MeetingRefreshmentRequest $existing = null): array
    {
        $isApproved = in_array($data['status'], ['approved', 'fulfilled'], true);
        $wasApproved = $existing !== null && $existing->approved_at !== null;

        [$approver, $approvedAt] = match (true) {
            ! $isApproved => [null, null],
            $wasApproved => [$existing->approved_by, $existing->approved_at],
            default => [$actingEmployeeId, now()],
        };

        return [
            ...$data,
            'approved_by' => $approver,
            'approved_at' => $approvedAt,
            'requested_by_id' => $data['requested_by'] ?? '',
            'approved_by_id' => $approver ?? '',
        ];
    }
}

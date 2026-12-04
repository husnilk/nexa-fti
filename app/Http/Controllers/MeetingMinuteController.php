<?php

namespace App\Http\Controllers;

use App\Http\Requests\MeetingMinuteStoreRequest;
use App\Http\Requests\MeetingMinuteUpdateRequest;
use App\Models\MeetingMinute;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class MeetingMinuteController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:meeting.manage');
    }

    public function store(MeetingMinuteStoreRequest $request): RedirectResponse
    {
        MeetingMinute::create($this->minuteData($request->validated()));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Minutes added successfully.')]);

        return back();
    }

    public function update(MeetingMinuteUpdateRequest $request, MeetingMinute $meetingMinute): RedirectResponse
    {
        $meetingMinute->update($this->minuteData($request->validated(), $meetingMinute));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Minutes updated successfully.')]);

        return back();
    }

    public function destroy(MeetingMinute $meetingMinute): RedirectResponse
    {
        $meetingMinute->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Minutes deleted successfully.')]);

        return back();
    }

    /**
     * Stamp the approval time when an approver is first named, clear it when
     * the approver is removed, and keep the legacy copy columns in step.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function minuteData(array $data, ?MeetingMinute $minute = null): array
    {
        $approver = $data['approved_by'] ?? null;

        $approvedAt = match (true) {
            $approver === null => null,
            $minute !== null && $minute->approved_by === $approver => $minute->approved_at,
            default => now(),
        };

        return [
            ...$data,
            'approved_at' => $approvedAt,
            'prepared_by_id' => $data['prepared_by'] ?? '',
            'approved_by_id' => $approver ?? '',
        ];
    }
}

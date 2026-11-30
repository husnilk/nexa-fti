<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Academic\Concerns\ListsPeople;
use App\Http\Requests\MeetingStoreRequest;
use App\Http\Requests\MeetingUpdateRequest;
use App\Models\Committee;
use App\Models\Employee;
use App\Models\Meeting;
use App\Models\Room;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class MeetingController extends Controller
{
    use ListsPeople;

    /**
     * @var list<string>
     */
    public const STATUSES = ['draft', 'scheduled', 'completed', 'cancelled'];

    /**
     * @var list<string>
     */
    public const TYPES = ['offline', 'online', 'hybrid'];

    public function __construct()
    {
        $this->middleware('permission:meeting.view|meeting.manage')->only(['index', 'show']);
        $this->middleware('permission:meeting.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Meetings, latest date first, filtered by search, status and type.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = in_array($request->input('status'), self::STATUSES, true) ? $request->input('status') : '';
        $type = in_array($request->input('type'), self::TYPES, true) ? $request->input('type') : '';
        $perPage = $this->perPage($request);

        $meetings = Meeting::query()
            ->with(['committee:id,name', 'room:id,name', 'chairman:id,name'])
            ->withCount(['meetingParticipants', 'meetingExternalParticipants'])
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('agenda', 'like', "%{$search}%")
                ->orWhereHas('committee', fn ($query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($status !== '', fn ($query) => $query->where('status', $status))
            ->when($type !== '', fn ($query) => $query->where('meeting_type', $type))
            ->orderByDesc('meeting_date')
            ->orderByDesc('start_time')
            ->paginate($perPage)
            ->withQueryString();

        $today = now()->toDateString();

        return Inertia::render('meetings/index', [
            'meetings' => $meetings,
            'summary' => [
                'total' => Meeting::count(),
                'today' => Meeting::whereDate('meeting_date', $today)->where('status', '!=', 'cancelled')->count(),
                'upcoming' => Meeting::whereDate('meeting_date', '>', $today)->where('status', 'scheduled')->count(),
                'completed' => Meeting::where('status', 'completed')->count(),
            ],
            ...$this->formOptions(),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'type' => $type,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(MeetingStoreRequest $request): RedirectResponse
    {
        Meeting::create($request->meetingData());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Meeting created successfully.')]);

        return back();
    }

    /**
     * A meeting with everyone invited, its minutes, documents, refreshment
     * requests and follow-up actions.
     */
    public function show(Meeting $meeting): Response
    {
        $meeting->load([
            'committee:id,name',
            'organizer:id,name',
            'chairman:id,name',
            'room:id,name,code',
            'meetingParticipants' => fn ($query) => $query->with('user:id,name')->orderBy('created_at'),
            'meetingExternalParticipants' => fn ($query) => $query->orderBy('created_at'),
            'meetingMinutes' => fn ($query) => $query->with(['preparedBy:id,name', 'approvedBy:id,name'])->orderByDesc('version'),
            'meetingDocuments' => fn ($query) => $query->with('uploadedBy:id,name')->orderByDesc('uploaded_at'),
            'meetingRefreshmentRequests' => fn ($query) => $query
                ->with(['requestedBy:id,name', 'approvedBy:id,name', 'meetingRefreshmentItems' => fn ($query) => $query->orderBy('created_at')])
                ->orderByDesc('request_date'),
            'meetingActionItems' => fn ($query) => $query->with('assignedTo:id,name')->orderBy('due_date'),
        ]);

        return Inertia::render('meetings/show', [
            'meeting' => $meeting,
            'people' => $this->peopleOptions(),
            ...$this->formOptions(),
        ]);
    }

    public function update(MeetingUpdateRequest $request, Meeting $meeting): RedirectResponse
    {
        $meeting->update($request->meetingData());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Meeting updated successfully.')]);

        return back();
    }

    /**
     * Delete a meeting together with everything recorded for it, including
     * the uploaded documents.
     */
    public function destroy(Meeting $meeting): RedirectResponse
    {
        $filePaths = $meeting->meetingDocuments()->pluck('file_path');

        DB::transaction(function () use ($meeting): void {
            $meeting->meetingParticipants()->delete();
            $meeting->meetingExternalParticipants()->delete();
            $meeting->meetingMinutes()->delete();
            $meeting->meetingDocuments()->delete();
            $meeting->meetingActionItems()->delete();

            foreach ($meeting->meetingRefreshmentRequests as $refreshmentRequest) {
                $refreshmentRequest->meetingRefreshmentItems()->delete();
                $refreshmentRequest->delete();
            }

            $meeting->delete();
        });

        Storage::disk('public')->delete($filePaths->filter()->all());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Meeting deleted successfully.')]);

        return to_route('meetings.index');
    }

    /**
     * Choices for the meeting form and the sub-record pop-ups.
     *
     * @return array{employees: Collection<int, array{id: string, name: string, emp_number: ?string}>, rooms: Collection<int, Room>, committees: Collection<int, Committee>}
     */
    private function formOptions(): array
    {
        return [
            'employees' => Employee::query()
                ->orderBy('name')
                ->get(['id', 'name', 'emp_number'])
                ->map(fn (Employee $employee): array => [
                    'id' => $employee->id,
                    'name' => $employee->name,
                    'emp_number' => $employee->emp_number,
                ]),
            'rooms' => Room::query()->orderBy('name')->get(['id', 'name', 'code']),
            'committees' => Committee::query()->orderBy('name')->get(['id', 'name']),
        ];
    }
}

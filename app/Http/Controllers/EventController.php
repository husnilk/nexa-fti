<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Controllers\Academic\Concerns\ListsPeople;
use App\Http\Requests\EventStoreRequest;
use App\Http\Requests\EventUpdateRequest;
use App\Models\Employee;
use App\Models\Event;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class EventController extends Controller
{
    use ListsPeople;

    /**
     * @var list<string>
     */
    public const STATUSES = ['draft', 'published', 'ongoing', 'completed', 'cancelled'];

    /**
     * @var list<string>
     */
    public const TYPES = ['seminar', 'workshop', 'training', 'conference', 'webinar', 'other'];

    public function __construct()
    {
        $this->middleware('permission:event.view|event.manage')->only(['index', 'show']);
        $this->middleware('permission:event.manage')->only(['store', 'update', 'destroy', 'publish']);
    }

    /**
     * Events, latest start first, filtered by search, status and type.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = in_array($request->input('status'), self::STATUSES, true) ? $request->input('status') : '';
        $type = in_array($request->input('type'), self::TYPES, true) ? $request->input('type') : '';
        $perPage = $this->perPage($request);

        $events = Event::query()
            ->with('createdBy:id,name')
            ->withCount('eventRegistrations')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('slug', 'like', "%{$search}%")
                ->orWhere('venue', 'like', "%{$search}%")
                ->orWhere('online_platform', 'like', "%{$search}%")))
            ->when($status !== '', fn ($query) => $query->where('status', $status))
            ->when($type !== '', fn ($query) => $query->where('event_type', $type))
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $counts = Event::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('events/index', [
            'events' => $events,
            'summary' => [
                'total' => (int) $counts->sum(),
                'draft' => (int) ($counts['draft'] ?? 0),
                'published' => (int) ($counts['published'] ?? 0) + (int) ($counts['ongoing'] ?? 0),
                'upcoming' => Event::query()
                    ->whereIn('status', ['published', 'ongoing'])
                    ->whereDate('end_date', '>=', today())
                    ->count(),
            ],
            'organizers' => $this->organizerOptions(),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'type' => $type,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(EventStoreRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['slug'] = $this->uniqueSlug($data['slug'] ?? null, $data['title']);

        if ($data['status'] === 'published') {
            $data += $this->publishedStamp($request);
        }

        Event::create($data);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Event created successfully.')]);

        return back();
    }

    /**
     * An event with its organizer and the people registered for it.
     */
    public function show(Event $event): Response
    {
        $event->load([
            'createdBy:id,name,emp_number',
            'publishedBy:id,name',
            'eventRegistrations' => fn ($query) => $query
                ->with('user:id,name,email')
                ->orderBy('registered_at'),
        ]);

        return Inertia::render('events/show', [
            'event' => $event,
            'organizers' => $this->organizerOptions(),
            'people' => $this->peopleOptions(),
        ]);
    }

    public function update(EventUpdateRequest $request, Event $event): RedirectResponse
    {
        $data = $request->validated();
        $data['slug'] = $this->uniqueSlug($data['slug'] ?? null, $data['title'], $event);

        if ($data['status'] === 'published' && $event->published_at === null) {
            $data += $this->publishedStamp($request);
        }

        $event->update($data);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Event updated successfully.')]);

        return back();
    }

    /**
     * Delete an event with everything recorded against it: registrations,
     * reminders, attendance, committee members and documents.
     */
    public function destroy(Event $event): RedirectResponse
    {
        DB::transaction(function () use ($event): void {
            $event->eventAttendances()->delete();
            $event->eventCommitteeMembers()->delete();
            $event->eventDocuments()->delete();
            $event->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Event deleted successfully.')]);

        return to_route('events.index');
    }

    /**
     * Make a draft event visible to participants.
     */
    public function publish(Request $request, Event $event): RedirectResponse
    {
        if ($event->status !== 'draft') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only draft events can be published.')]);

            return back();
        }

        $event->update(['status' => 'published'] + $this->publishedStamp($request));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Event published successfully.')]);

        return back();
    }

    /**
     * Who published the event and when: the signed-in user, whose id is also
     * their employee id.
     *
     * @return array{published_by: string, published_by_id: string, published_at: Carbon}
     */
    private function publishedStamp(Request $request): array
    {
        $userId = (string) $request->user()->id;

        return [
            'published_by' => $userId,
            'published_by_id' => $userId,
            'published_at' => now(),
        ];
    }

    /**
     * The slug given, or one made from the title, with a number added when
     * another event already uses it.
     */
    private function uniqueSlug(?string $slug, string $title, ?Event $ignore = null): string
    {
        $base = Str::slug($slug ?: $title) ?: 'event';
        $candidate = $base;
        $suffix = 2;

        while (Event::query()
            ->where('slug', $candidate)
            ->when($ignore, fn ($query) => $query->whereKeyNot($ignore->getKey()))
            ->exists()) {
            $candidate = "{$base}-{$suffix}";
            $suffix++;
        }

        return $candidate;
    }

    /**
     * Staff who can organize an event.
     *
     * @return Collection<int, array{id: string, name: string, emp_number: ?string}>
     */
    private function organizerOptions(): Collection
    {
        return Employee::query()
            ->orderBy('name')
            ->get(['id', 'name', 'emp_number'])
            ->map(fn (Employee $employee): array => [
                'id' => $employee->id,
                'name' => $employee->name,
                'emp_number' => $employee->emp_number,
            ]);
    }
}

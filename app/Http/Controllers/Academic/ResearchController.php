<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Academic\Concerns\ListsPeople;
use App\Http\Controllers\Controller;
use App\Http\Requests\ResearchStoreRequest;
use App\Http\Requests\ResearchUpdateRequest;
use App\Models\Research;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ResearchController extends Controller
{
    use ListsPeople;

    /**
     * @var list<string>
     */
    public const STATUSES = ['proposed', 'ongoing', 'completed'];

    public function __construct()
    {
        $this->middleware('permission:research.view')->only(['index', 'show']);
        $this->middleware('permission:research.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Research projects, newest first, filtered by search and status.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = in_array($request->input('status'), self::STATUSES, true) ? $request->input('status') : '';
        $perPage = $this->perPage($request);

        $research = Research::query()
            ->withCount(['researchMembers', 'publications'])
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('funding_source', 'like', "%{$search}%")))
            ->when($status !== '', fn ($query) => $query->where('status', $status))
            ->orderByDesc('start_date')
            ->paginate($perPage)
            ->withQueryString();

        $counts = Research::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('research/index', [
            'research' => $research,
            'summary' => [
                'total' => (int) $counts->sum(),
                'proposed' => (int) ($counts['proposed'] ?? 0),
                'ongoing' => (int) ($counts['ongoing'] ?? 0),
                'completed' => (int) ($counts['completed'] ?? 0),
            ],
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(ResearchStoreRequest $request): RedirectResponse
    {
        Research::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Research created successfully.')]);

        return back();
    }

    /**
     * A research project with its members and the publications it produced.
     */
    public function show(Research $research): Response
    {
        $research->load([
            'researchMembers' => fn ($query) => $query->with('user:id,name')->orderBy('created_at'),
            'publications' => fn ($query) => $query
                ->with(['journalPublication:id,journal_name', 'conferenceProceeding:id,conference_name'])
                ->orderByDesc('publication_date'),
        ]);

        return Inertia::render('research/show', [
            'research' => $research,
            'people' => $this->peopleOptions(),
        ]);
    }

    public function update(ResearchUpdateRequest $request, Research $research): RedirectResponse
    {
        $research->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Research updated successfully.')]);

        return back();
    }

    /**
     * Delete a project and its member list. A project that publications point
     * to is refused, as deleting it would leave them pointing at nothing.
     */
    public function destroy(Research $research): RedirectResponse
    {
        if ($research->publications()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This research still has publications and cannot be deleted.')]);

            return back();
        }

        $research->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Research deleted successfully.')]);

        return to_route('research.index');
    }
}

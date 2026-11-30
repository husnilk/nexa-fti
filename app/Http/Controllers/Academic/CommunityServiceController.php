<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Academic\Concerns\ListsPeople;
use App\Http\Controllers\Controller;
use App\Http\Requests\CommunityServiceStoreRequest;
use App\Http\Requests\CommunityServiceUpdateRequest;
use App\Models\CommunityService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CommunityServiceController extends Controller
{
    use ListsPeople;

    /**
     * @var list<string>
     */
    public const STATUSES = ['proposed', 'ongoing', 'completed'];

    public function __construct()
    {
        $this->middleware('permission:community_service.view')->only(['index', 'show']);
        $this->middleware('permission:community_service.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Community service projects, newest first, filtered by search and status.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = in_array($request->input('status'), self::STATUSES, true) ? $request->input('status') : '';
        $perPage = $this->perPage($request);

        $communityServices = CommunityService::query()
            ->withCount('communityServiceMembers')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('location', 'like', "%{$search}%")
                ->orWhere('funding_source', 'like', "%{$search}%")))
            ->when($status !== '', fn ($query) => $query->where('status', $status))
            ->orderByDesc('start_date')
            ->paginate($perPage)
            ->withQueryString();

        $counts = CommunityService::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('community-service/index', [
            'communityServices' => $communityServices,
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

    public function store(CommunityServiceStoreRequest $request): RedirectResponse
    {
        CommunityService::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Community service created successfully.')]);

        return back();
    }

    /**
     * A community service project with its team.
     */
    public function show(CommunityService $communityService): Response
    {
        $communityService->load([
            'communityServiceMembers' => fn ($query) => $query->with('user:id,name')->orderBy('created_at'),
        ]);

        return Inertia::render('community-service/show', [
            'communityService' => $communityService,
            'people' => $this->peopleOptions(),
        ]);
    }

    public function update(CommunityServiceUpdateRequest $request, CommunityService $communityService): RedirectResponse
    {
        $communityService->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Community service updated successfully.')]);

        return back();
    }

    public function destroy(CommunityService $communityService): RedirectResponse
    {
        $communityService->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Community service deleted successfully.')]);

        return to_route('community-services.index');
    }
}

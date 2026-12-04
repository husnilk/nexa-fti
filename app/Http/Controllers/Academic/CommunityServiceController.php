<?php

namespace App\Http\Controllers\Academic;

use App\Exports\CommunityServiceExport;
use App\Http\Controllers\Academic\Concerns\ListsPeople;
use App\Http\Controllers\Controller;
use App\Http\Requests\CommunityServiceStoreRequest;
use App\Http\Requests\CommunityServiceUpdateRequest;
use App\Models\CommunityService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class CommunityServiceController extends Controller
{
    use ListsPeople;

    /**
     * @var list<string>
     */
    public const STATUSES = ['proposed', 'ongoing', 'completed'];

    public function __construct()
    {
        $this->middleware('permission:community_service.view')->only(['index', 'show', 'export']);
        $this->middleware('permission:community_service.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Community service projects, newest first, filtered by search and status.
     */
    public function index(Request $request): Response
    {
        $search = $request->string('search')->trim()->value();
        $status = in_array($request->input('status'), self::STATUSES, true) ? $request->input('status') : '';
        $perPage = $this->perPage($request);

        $communityServices = $this->filteredCommunityServices($search, $status)
            ->withCount('communityServiceMembers')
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

    /**
     * Download the community service projects matching the list filters
     * (search and status) as an Excel sheet.
     */
    public function export(Request $request): BinaryFileResponse
    {
        $search = $request->string('search')->trim()->value();
        $status = in_array($request->input('status'), self::STATUSES, true) ? $request->input('status') : '';

        $communityServices = $this->filteredCommunityServices($search, $status)
            ->orderByDesc('start_date')
            ->orderBy('title');

        return Excel::download(
            new CommunityServiceExport($communityServices),
            str(__('Community Service').' '.now()->format('Y-m-d'))->slug()->append('.xlsx')->toString(),
        );
    }

    /**
     * Scope the community service query by search term and status.
     *
     * @return Builder<CommunityService>
     */
    private function filteredCommunityServices(string $search, string $status): Builder
    {
        return CommunityService::query()
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('location', 'like', "%{$search}%")
                ->orWhere('funding_source', 'like', "%{$search}%")))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status));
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

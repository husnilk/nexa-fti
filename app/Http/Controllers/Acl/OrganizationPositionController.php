<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOrganizationPositionRequest;
use App\Http\Requests\UpdateOrganizationPositionRequest;
use App\Models\Organization;
use App\Models\OrganizationPosition;
use App\Models\Position;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationPositionController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:organization.view|organization.manage')->only(['index', 'show']);
        $this->middleware('permission:organization.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Display a listing of the resource.
     */
    public function index(): Response
    {
        $search = request('search');
        $organizationId = request('organization_id');

        return Inertia::render('organization-positions/index', [
            'organizationPositions' => OrganizationPosition::query()
                ->with([
                    'organization:id,name,code,is_active',
                    'position:id,name,grade,job_value,cg,skp_point,is_active',
                ])
                ->when($search, function (Builder $query, string $search) {
                    $query->where(function (Builder $searchQuery) use ($search) {
                        $searchQuery
                            ->whereHas('position', fn (Builder $positionQuery) => $positionQuery->where('name', 'like', "%{$search}%"))
                            ->orWhereHas('organization', fn (Builder $organizationQuery) => $organizationQuery
                                ->where('name', 'like', "%{$search}%")
                                ->orWhere('code', 'like', "%{$search}%"));
                    });
                })
                ->when($organizationId, fn (Builder $query, string $organizationId) => $query->where('organization_id', $organizationId))
                ->orderByDesc('grade')
                ->orderBy('id')
                ->get(),
            'organizations' => $this->organizationOptions(),
            'positions' => $this->positionOptions(),
            'filters' => [
                'search' => $search,
                'organization_id' => $organizationId,
            ],
        ]);
    }

    /**
     * Display the specified resource.
     */
    public function show(OrganizationPosition $organizationPosition): Response
    {
        $organizationPosition->load([
            'organization' => fn ($query) => $query->with(['organizationType:id,name,level', 'parent:id,name']),
            'position' => fn ($query) => $query->with(['parent:id,name', 'responsibilities']),
        ]);

        return Inertia::render('organization-positions/show', [
            'organizationPosition' => $organizationPosition,
            'siblingPositions' => OrganizationPosition::query()
                ->with('position:id,name')
                ->where('organization_id', $organizationPosition->organization_id)
                ->whereKeyNot($organizationPosition->id)
                ->orderByDesc('grade')
                ->get(),
            'organizations' => $this->organizationOptions(),
            'positions' => $this->positionOptions(),
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreOrganizationPositionRequest $request): RedirectResponse
    {
        $organizationPosition = OrganizationPosition::create($request->validated());

        return redirect()->back(fallback: route('organizations.show', $organizationPosition->organization_id));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateOrganizationPositionRequest $request, OrganizationPosition $organizationPosition): RedirectResponse
    {
        $organizationPosition->update($request->validated());

        return redirect()->back(fallback: route('organizations.show', $organizationPosition->organization_id));
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(OrganizationPosition $organizationPosition): RedirectResponse
    {
        $organizationId = $organizationPosition->organization_id;
        $wasViewingDetail = url()->previous() === route('organization-positions.show', $organizationPosition);

        $organizationPosition->delete();

        if ($wasViewingDetail) {
            return redirect()->route('organization-positions.index');
        }

        return redirect()->back(fallback: route('organizations.show', $organizationId));
    }

    /**
     * @return Collection<int, Organization>
     */
    private function organizationOptions(): Collection
    {
        return Organization::query()->orderBy('name')->get(['id', 'name', 'code']);
    }

    /**
     * @return Collection<int, Position>
     */
    private function positionOptions(): Collection
    {
        return Position::query()->orderBy('name')->get(['id', 'name', 'grade', 'job_value', 'cg', 'skp_point', 'is_active']);
    }
}

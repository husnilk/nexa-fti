<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePositionRequest;
use App\Http\Requests\UpdatePositionRequest;
use App\Models\Position;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PositionController extends Controller
{
    /** The status filter's options. */
    private const STATUSES = ['active', 'inactive'];

    public function __construct()
    {
        $this->middleware('permission:organization.view|organization.manage')->only(['index', 'show', 'organizationPositions']);
        $this->middleware('permission:organization.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Master positions by name, searchable and filterable by status, with how
     * many organizations, sub-positions and employee records use each one.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';

        $positions = Position::query()
            ->with('parent:id,name')
            ->withCount(['organizationPositions', 'children', 'employeePositionHistories'])
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('grade', 'like', "%{$search}%")
                ->orWhere('job_value', 'like', "%{$search}%")
                ->orWhere('cg', 'like', "%{$search}%")
                ->orWhere('skp_point', 'like', "%{$search}%")))
            ->when($status !== '', fn (Builder $query) => $query->where('is_active', $status === 'active'))
            ->orderBy('name')
            ->get();

        return Inertia::render('positions/index', [
            'positions' => $positions,
            'summary' => [
                'total' => Position::query()->count(),
                'active' => Position::query()->where('is_active', true)->count(),
                'top_level' => Position::query()->whereNull('parent_id')->count(),
                'assigned' => Position::query()->has('organizationPositions')->count(),
            ],
            'parentPositions' => Position::query()->orderBy('name')->get(['id', 'name']),
            'filters' => ['search' => $search, 'status' => $status],
        ]);
    }

    /**
     * A position with its place in the hierarchy, its responsibilities and the
     * organizations it is assigned to, plus what the edit form needs.
     */
    public function show(Position $position): Response
    {
        return Inertia::render('positions/show', [
            'position' => $position
                ->load([
                    'parent:id,name',
                    'children' => fn ($query) => $query->orderBy('name'),
                    'responsibilities',
                    'organizationPositions' => fn ($query) => $query->with('organization:id,name,code,is_active'),
                ])
                ->loadCount(['organizationPositions', 'children', 'employeePositionHistories']),
            'parentPositions' => Position::query()
                ->whereKeyNot($position->id)
                ->orderBy('name')
                ->get(['id', 'name']),
        ]);
    }

    public function organizationPositions(): Response
    {
        return Inertia::render('positions/organization-positions', [
            'positions' => Position::query()
                ->with([
                    'organizationPositions.organization:id,name,code,is_active',
                ])
                ->withCount('organizationPositions')
                ->latest()
                ->get(),
        ]);
    }

    public function store(StorePositionRequest $request): RedirectResponse
    {
        Position::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Position created.')]);

        return back();
    }

    public function update(UpdatePositionRequest $request, Position $position): RedirectResponse
    {
        $position->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Position updated.')]);

        return back();
    }

    /**
     * Delete a position nothing depends on. One recorded in employee position
     * histories or assigned to organizations is refused: the first would fail
     * at the database, the second would silently drop those assignments.
     */
    public function destroy(Position $position): RedirectResponse
    {
        if ($position->employeePositionHistories()->exists() || $position->organizationPositions()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This position is assigned to organizations or recorded in employee histories and cannot be deleted.')]);

            return back();
        }

        $position->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Position deleted.')]);

        return redirect()->route('positions.index');
    }
}

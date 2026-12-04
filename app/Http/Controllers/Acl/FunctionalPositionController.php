<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreFunctionalPositionRequest;
use App\Http\Requests\UpdateFunctionalPositionRequest;
use App\Models\FunctionalPosition;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FunctionalPositionController extends Controller
{
    /** The status filter values the list accepts. */
    private const STATUSES = ['active', 'inactive'];

    public function __construct()
    {
        $this->middleware('permission:organization.view|organization.manage')->only(['index', 'show']);
        $this->middleware('permission:organization.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Functional positions ordered by level and name, searchable by name, code,
     * grade or job value and filterable by status, with how many lecturers and
     * employee histories use each one (a position in use cannot be deleted).
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';

        return Inertia::render('functional-positions/index', [
            'functionalPositions' => FunctionalPosition::query()
                ->withCount(['histories', 'lecturers'])
                ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhere('grade', 'like', "%{$search}%")
                    ->orWhere('job_value', 'like', "%{$search}%")))
                ->when($status !== '', fn (Builder $query) => $query->where('is_active', $status === 'active'))
                ->orderBy('level')
                ->orderBy('name')
                ->get(),
            'summary' => [
                'total' => FunctionalPosition::query()->count(),
                'active' => FunctionalPosition::query()->where('is_active', true)->count(),
                'lecturers' => FunctionalPosition::query()->has('lecturers')->count(),
                'highest_grade' => (int) FunctionalPosition::query()->max('grade'),
            ],
            'filters' => ['search' => $search, 'status' => $status],
        ]);
    }

    public function store(StoreFunctionalPositionRequest $request): RedirectResponse
    {
        FunctionalPosition::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Functional position created.')]);

        return back();
    }

    public function show(FunctionalPosition $functionalPosition): Response
    {
        return Inertia::render('functional-positions/show', [
            'functionalPosition' => $functionalPosition->loadCount(['histories', 'lecturers']),
        ]);
    }

    public function update(UpdateFunctionalPositionRequest $request, FunctionalPosition $functionalPosition): RedirectResponse
    {
        $functionalPosition->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Functional position updated.')]);

        return back();
    }

    /**
     * Delete a functional position nobody holds. Lecturers and employee
     * histories that reference it block the delete in the database, so that is
     * refused with a message instead.
     */
    public function destroy(FunctionalPosition $functionalPosition): RedirectResponse
    {
        if ($functionalPosition->histories()->exists() || $functionalPosition->lecturers()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This functional position is held by lecturers or recorded in employee histories and cannot be deleted.')]);

            return redirect()->route('functional-positions.index');
        }

        $functionalPosition->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Functional position deleted.')]);

        return redirect()->route('functional-positions.index');
    }
}

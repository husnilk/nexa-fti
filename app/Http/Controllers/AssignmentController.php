<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\AssignmentStoreRequest;
use App\Http\Requests\AssignmentUpdateRequest;
use App\Models\Assignment;
use App\Models\AssignmentProgress;
use App\Models\Employee;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class AssignmentController extends Controller
{
    /** The statuses an assignment can have, in the order the filter lists them. */
    private const STATUSES = ['assigned', 'in_progress', 'delegated', 'completed', 'cancelled'];

    public function __construct()
    {
        $this->middleware('permission:assignment.view|assignment.manage')->only(['index', 'show']);
        $this->middleware('permission:assignment.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Assignments, newest first, searchable by title or description and
     * filterable by status, with the options the assignment form needs.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $status = in_array($request->query('status'), self::STATUSES, true) ? $request->query('status') : '';

        $assignments = Assignment::query()
            ->with(['assignedByEmployee:id,name', 'assignedToEmployee:id,name,emp_number', 'parent:id,title'])
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('description', 'like', "%{$search}%")))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->latest()
            ->get();

        $counts = Assignment::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('assignments/index', [
            'assignments' => $assignments,
            'summary' => [
                'assigned' => (int) $counts->get('assigned', 0),
                'in_progress' => (int) $counts->get('in_progress', 0),
                'completed' => (int) $counts->get('completed', 0),
                'overdue' => Assignment::query()
                    ->whereNotIn('status', ['completed', 'cancelled'])
                    ->whereDate('due_date', '<', today())
                    ->count(),
            ],
            'employees' => $this->employeeOptions(),
            'parentAssignments' => Assignment::query()->orderBy('title')->get(['id', 'title']),
            'filters' => ['search' => $search, 'status' => $status],
        ]);
    }

    public function store(AssignmentStoreRequest $request): RedirectResponse
    {
        Assignment::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Assignment created successfully.')]);

        return back();
    }

    /**
     * An assignment with its people, parent and progress log, newest progress
     * first, plus the options the edit form needs.
     */
    public function show(Assignment $assignment): Response
    {
        $assignment->load([
            'assignedByEmployee:id,name,emp_number',
            'assignedToEmployee:id,name,emp_number',
            'parent:id,title',
            'progresses' => fn ($query) => $query->with('employee:id,name')->latest('progress_date')->latest('id'),
        ]);

        return Inertia::render('assignments/show', [
            'assignment' => $assignment,
            'employees' => $this->employeeOptions(),
            'parentAssignments' => Assignment::query()
                ->whereKeyNot($assignment->id)
                ->orderBy('title')
                ->get(['id', 'title']),
        ]);
    }

    public function update(AssignmentUpdateRequest $request, Assignment $assignment): RedirectResponse
    {
        $assignment->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Assignment updated successfully.')]);

        return back();
    }

    /**
     * Delete the assignment with its sub-assignments and all their progress. The
     * sub-assignments cascade in the database, but progress rows do not, so they
     * are removed first.
     */
    public function destroy(Assignment $assignment): RedirectResponse
    {
        DB::transaction(function () use ($assignment): void {
            $ids = collect([$assignment->id]);
            $level = $ids;

            while ($level->isNotEmpty()) {
                $level = Assignment::query()->whereIn('parent_id', $level)->pluck('id');
                $ids = $ids->merge($level);
            }

            AssignmentProgress::query()->whereIn('assignment_id', $ids)->delete();
            $assignment->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Assignment deleted successfully.')]);

        return redirect()->route('assignments.index');
    }

    /**
     * The employees offered in the assignment form, active ones first by name.
     *
     * @return Collection<int, Employee>
     */
    private function employeeOptions(): Collection
    {
        return Employee::query()
            ->orderByDesc('status')
            ->orderBy('name')
            ->get(['id', 'name', 'emp_number'])
            ->toBase();
    }
}

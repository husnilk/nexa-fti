<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTrainingRequest;
use App\Http\Requests\UpdateTrainingRequest;
use App\Models\Employee;
use App\Models\Training;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class TrainingController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:training.view')->only(['index', 'show']);
        $this->middleware('permission:training.manage')->except(['index', 'show']);
    }

    /**
     * Trainings, most recent first, searchable by title, provider or location,
     * with the options the training form needs.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $today = today();

        $trainings = Training::query()
            ->with('employees:id,name')
            ->withCount('employees')
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('provider', 'like', "%{$search}%")
                ->orWhere('location', 'like', "%{$search}%")))
            ->orderByDesc('start_date')
            ->get();

        return Inertia::render('trainings/index', [
            'trainings' => $trainings,
            'summary' => [
                'total' => Training::query()->count(),
                'upcoming' => Training::query()->whereDate('start_date', '>', $today)->count(),
                'this_year_hours' => (int) Training::query()->whereYear('start_date', $today->year)->sum('hours'),
                'participants' => DB::table('employee_training')->distinct()->count('employee_id'),
            ],
            'employees' => $this->employeeOptions(),
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StoreTrainingRequest $request): RedirectResponse
    {
        $validated = $request->safe()->except(['certificate_file', 'employee_ids']);

        if ($request->hasFile('certificate_file')) {
            $validated['certificate_file'] = $request->file('certificate_file')->store('training/certificates', 'public');
        }

        $training = Training::create($validated);
        $training->employees()->sync($request->validated('employee_ids', []));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Training created successfully.')]);

        return back();
    }

    /**
     * A training with its participants, plus the options the edit form needs.
     */
    public function show(Training $training): Response
    {
        $training->load('employees:id,name,emp_number');

        return Inertia::render('trainings/show', [
            'training' => $training,
            'employees' => $this->employeeOptions(),
        ]);
    }

    /**
     * Update a training. The participant list is replaced by the one submitted,
     * so clearing every participant removes them all.
     */
    public function update(UpdateTrainingRequest $request, Training $training): RedirectResponse
    {
        $validated = $request->safe()->except(['certificate_file', 'employee_ids']);

        if ($request->hasFile('certificate_file')) {
            if ($training->certificate_file) {
                Storage::disk('public')->delete($training->certificate_file);
            }

            $validated['certificate_file'] = $request->file('certificate_file')->store('training/certificates', 'public');
        }

        $training->update($validated);
        $training->employees()->sync($request->validated('employee_ids', []));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Training updated successfully.')]);

        return back();
    }

    public function destroy(Training $training): RedirectResponse
    {
        if ($training->certificate_file) {
            Storage::disk('public')->delete($training->certificate_file);
        }

        $training->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Training deleted successfully.')]);

        return redirect()->route('trainings.index');
    }

    /**
     * The employees offered as participants, active ones first by name.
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

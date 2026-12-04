<?php

namespace App\Http\Controllers;

use App\Http\Requests\CommitteeStoreRequest;
use App\Http\Requests\CommitteeUpdateRequest;
use App\Models\Committee;
use App\Models\CommitteeDocument;
use App\Models\CommitteeExpenseItem;
use App\Models\CommitteeTask;
use App\Models\Employee;
use App\Models\Meeting;
use App\Models\Organization;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class CommitteeController extends Controller
{
    /**
     * Committees, newest first, filtered by search and status.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = in_array($request->input('status'), Committee::STATUSES, true) ? $request->input('status') : '';
        $perPage = $this->perPage($request);

        $committees = Committee::query()
            ->with(['chairman:id,name,emp_number', 'organization:id,name'])
            ->withCount('committeeMembers')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('code', 'like', "%{$search}%")))
            ->when($status !== '', fn ($query) => $query->where('status', $status))
            ->orderByDesc('start_date')
            ->paginate($perPage)
            ->withQueryString();

        $counts = Committee::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('committees/index', [
            'committees' => $committees,
            'summary' => [
                'total' => (int) $counts->sum(),
                'draft' => (int) ($counts['draft'] ?? 0),
                'active' => (int) ($counts['active'] ?? 0),
                'completed' => (int) ($counts['completed'] ?? 0),
            ],
            'employees' => $this->employeeOptions(),
            'organizations' => Organization::query()->orderBy('name')->get(['id', 'name']),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(CommitteeStoreRequest $request): RedirectResponse
    {
        Committee::create([
            ...$request->validated(),
            // Unused columns left by the scaffolding that cannot be null.
            'chairman_id_id' => 0,
            'sponsor_unit_id_id' => 0,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Committee created successfully.')]);

        return back();
    }

    /**
     * A committee with its members, tasks, finances, documents and progress
     * reports.
     */
    public function show(Committee $committee): Response
    {
        $committee->load([
            'chairman:id,name,emp_number',
            'organization:id,name',
            'committeeMembers' => fn ($query) => $query
                ->with('user:id,name')
                ->orderByDesc('is_leader')
                ->orderBy('created_at'),
            'committeeTasks' => fn ($query) => $query
                ->with(['committeeTaskProgresses' => fn ($query) => $query
                    ->with('createdBy:id,name')
                    ->orderByDesc('progress_date')])
                ->orderByRaw('due_date is null')
                ->orderBy('due_date')
                ->orderBy('created_at'),
            'committeeBudgets' => fn ($query) => $query
                ->with(['committeeBudgetItems' => fn ($query) => $query->orderBy('created_at'), 'preparedBy:id,name', 'approvedBy:id,name'])
                ->orderByDesc('prepared_at'),
            'committeeExpenses' => fn ($query) => $query
                ->with(['committeeExpenseItems' => fn ($query) => $query->orderBy('created_at'), 'submittedBy:id,name', 'approvedBy:id,name'])
                ->orderByDesc('expense_date'),
            'committeeDocuments' => fn ($query) => $query
                ->with('uploadedBy:id,name')
                ->orderByDesc('uploaded_at'),
            'committeeProgresses' => fn ($query) => $query
                ->with('reportedBy:id,name')
                ->orderByDesc('progress_date'),
        ]);

        return Inertia::render('committees/show', [
            'committee' => $committee,
            'hasMeetings' => Meeting::query()->where('committee_id', $committee->id)->exists(),
            'employees' => $this->employeeOptions(),
            'organizations' => Organization::query()->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function update(CommitteeUpdateRequest $request, Committee $committee): RedirectResponse
    {
        $committee->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Committee updated successfully.')]);

        return back();
    }

    /**
     * Delete a committee with everything recorded under it. A committee that
     * meetings point to is refused, as those belong to the meetings module.
     */
    public function destroy(Committee $committee): RedirectResponse
    {
        if (Meeting::query()->where('committee_id', $committee->id)->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This committee still has meetings and cannot be deleted.')]);

            return back();
        }

        $files = DB::transaction(function () use ($committee): Collection {
            $expenseIds = $committee->committeeExpenses()->pluck('id');
            $budgetIds = $committee->committeeBudgets()->pluck('id');
            $taskIds = $committee->committeeTasks()->pluck('id');

            $files = CommitteeExpenseItem::query()
                ->whereIn('committee_expense_id', $expenseIds)
                ->whereNotNull('receipt_file')
                ->pluck('receipt_file')
                ->merge($committee->committeeDocuments()->pluck('file_path'));

            CommitteeExpenseItem::query()->whereIn('committee_expense_id', $expenseIds)->delete();
            $committee->committeeExpenses()->delete();
            DB::table('committee_budget_items')->whereIn('committee_budget_id', $budgetIds)->delete();
            $committee->committeeBudgets()->delete();
            DB::table('committee_task_progress')->whereIn('committee_task_id', $taskIds)->delete();
            CommitteeTask::query()->whereIn('id', $taskIds)->update(['parent_id' => null]);
            $committee->committeeTasks()->delete();
            $committee->committeeMembers()->update(['supervisor_id' => null]);
            $committee->committeeMembers()->delete();
            $committee->committeeProgresses()->delete();
            CommitteeDocument::query()->where('committee_id', $committee->id)->delete();
            $committee->delete();

            return $files;
        });

        Storage::disk('public')->delete($files->all());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Committee deleted successfully.')]);

        return to_route('committees.index');
    }

    /**
     * Staff who can chair a committee or sit on one.
     *
     * @return Collection<int, Employee>
     */
    private function employeeOptions(): Collection
    {
        return Employee::query()->orderBy('name')->get(['id', 'name', 'emp_number']);
    }
}

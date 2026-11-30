<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ActsAsEmployee;
use App\Http\Requests\CommitteeBudgetStoreRequest;
use App\Http\Requests\CommitteeBudgetUpdateRequest;
use App\Models\CommitteeBudget;
use App\Models\CommitteeBudgetItem;
use App\Models\CommitteeExpenseItem;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CommitteeBudgetController extends Controller
{
    use ActsAsEmployee;

    /**
     * Draw up a budget, prepared by the signed-in employee.
     */
    public function store(CommitteeBudgetStoreRequest $request): RedirectResponse
    {
        $data = $request->validated();

        CommitteeBudget::create([
            ...$data,
            ...$this->approvalStamp($request, $data['status']),
            'prepared_by' => $this->actingEmployeeId($request),
            // Unused columns left by the scaffolding that cannot be null.
            'prepared_by_id' => 0,
            'approved_by_id' => 0,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Budget created successfully.')]);

        return back();
    }

    public function update(CommitteeBudgetUpdateRequest $request, CommitteeBudget $committeeBudget): RedirectResponse
    {
        $data = $request->validated();

        $committeeBudget->update([
            ...$data,
            ...$this->approvalStamp($request, $data['status'], $committeeBudget),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Budget updated successfully.')]);

        return back();
    }

    /**
     * Delete a budget with its lines. Expense items charged to those lines
     * are kept, no longer linked to a line.
     */
    public function destroy(CommitteeBudget $committeeBudget): RedirectResponse
    {
        DB::transaction(function () use ($committeeBudget): void {
            $itemIds = $committeeBudget->committeeBudgetItems()->pluck('id');

            CommitteeExpenseItem::query()->whereIn('committee_budget_item_id', $itemIds)->update(['committee_budget_item_id' => null]);
            CommitteeBudgetItem::query()->whereIn('id', $itemIds)->delete();
            $committeeBudget->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Budget deleted successfully.')]);

        return back();
    }
}

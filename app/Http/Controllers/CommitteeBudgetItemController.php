<?php

namespace App\Http\Controllers;

use App\Http\Requests\CommitteeBudgetItemStoreRequest;
use App\Http\Requests\CommitteeBudgetItemUpdateRequest;
use App\Models\CommitteeBudgetItem;
use App\Models\CommitteeExpenseItem;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CommitteeBudgetItemController extends Controller
{
    /**
     * Add a budget line. Its total is worked out here, not taken from the form.
     */
    public function store(CommitteeBudgetItemStoreRequest $request): RedirectResponse
    {
        $data = $request->validated();

        CommitteeBudgetItem::create([
            ...$data,
            'total_amount' => round($data['quantity'] * $data['unit_price'], 2),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Budget line added successfully.')]);

        return back();
    }

    public function update(CommitteeBudgetItemUpdateRequest $request, CommitteeBudgetItem $committeeBudgetItem): RedirectResponse
    {
        $data = $request->validated();

        $committeeBudgetItem->update([
            ...$data,
            'total_amount' => round($data['quantity'] * $data['unit_price'], 2),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Budget line updated successfully.')]);

        return back();
    }

    /**
     * Remove a budget line. Expense items charged to it are kept, unlinked.
     */
    public function destroy(CommitteeBudgetItem $committeeBudgetItem): RedirectResponse
    {
        DB::transaction(function () use ($committeeBudgetItem): void {
            CommitteeExpenseItem::query()->where('committee_budget_item_id', $committeeBudgetItem->id)->update(['committee_budget_item_id' => null]);
            $committeeBudgetItem->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Budget line removed successfully.')]);

        return back();
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\CommitteeExpenseItemStoreRequest;
use App\Http\Requests\CommitteeExpenseItemUpdateRequest;
use App\Models\CommitteeExpenseItem;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class CommitteeExpenseItemController extends Controller
{
    /**
     * Add an item to an expense, with an optional receipt scan. Its total is
     * worked out here, not taken from the form.
     */
    public function store(CommitteeExpenseItemStoreRequest $request): RedirectResponse
    {
        $data = $request->safe()->except('receipt_file');

        CommitteeExpenseItem::create([
            ...$data,
            'total_amount' => round($data['quantity'] * $data['unit_price'], 2),
            'receipt_file' => $request->file('receipt_file')?->store('committee-receipts', 'public'),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Expense item added successfully.')]);

        return back();
    }

    /**
     * Change an expense item. A new receipt replaces the old one.
     */
    public function update(CommitteeExpenseItemUpdateRequest $request, CommitteeExpenseItem $committeeExpenseItem): RedirectResponse
    {
        $data = $request->safe()->except('receipt_file');
        $data['total_amount'] = round($data['quantity'] * $data['unit_price'], 2);

        if ($request->hasFile('receipt_file')) {
            if ($committeeExpenseItem->receipt_file) {
                Storage::disk('public')->delete($committeeExpenseItem->receipt_file);
            }

            $data['receipt_file'] = $request->file('receipt_file')->store('committee-receipts', 'public');
        }

        $committeeExpenseItem->update($data);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Expense item updated successfully.')]);

        return back();
    }

    public function destroy(CommitteeExpenseItem $committeeExpenseItem): RedirectResponse
    {
        if ($committeeExpenseItem->receipt_file) {
            Storage::disk('public')->delete($committeeExpenseItem->receipt_file);
        }

        $committeeExpenseItem->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Expense item removed successfully.')]);

        return back();
    }
}

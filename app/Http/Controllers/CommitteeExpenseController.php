<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ActsAsEmployee;
use App\Http\Requests\CommitteeExpenseStoreRequest;
use App\Http\Requests\CommitteeExpenseUpdateRequest;
use App\Models\CommitteeExpense;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class CommitteeExpenseController extends Controller
{
    use ActsAsEmployee;

    /**
     * Record an expense claim, submitted by the signed-in employee.
     */
    public function store(CommitteeExpenseStoreRequest $request): RedirectResponse
    {
        $data = $request->validated();

        CommitteeExpense::create([
            ...$data,
            ...$this->approvalStamp($request, $data['status']),
            'submitted_by' => $this->actingEmployeeId($request),
            // Unused columns left by the scaffolding that cannot be null.
            'submitted_by_id' => 0,
            'approved_by_id' => 0,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Expense created successfully.')]);

        return back();
    }

    public function update(CommitteeExpenseUpdateRequest $request, CommitteeExpense $committeeExpense): RedirectResponse
    {
        $data = $request->validated();

        $committeeExpense->update([
            ...$data,
            ...$this->approvalStamp($request, $data['status'], $committeeExpense),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Expense updated successfully.')]);

        return back();
    }

    /**
     * Delete an expense with its items and their receipts.
     */
    public function destroy(CommitteeExpense $committeeExpense): RedirectResponse
    {
        $receipts = DB::transaction(function () use ($committeeExpense) {
            $receipts = $committeeExpense->committeeExpenseItems()->whereNotNull('receipt_file')->pluck('receipt_file');

            $committeeExpense->committeeExpenseItems()->delete();
            $committeeExpense->delete();

            return $receipts;
        });

        Storage::disk('public')->delete($receipts->all());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Expense deleted successfully.')]);

        return back();
    }
}

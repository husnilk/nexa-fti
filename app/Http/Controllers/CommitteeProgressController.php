<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ActsAsEmployee;
use App\Http\Requests\CommitteeProgressStoreRequest;
use App\Http\Requests\CommitteeProgressUpdateRequest;
use App\Models\CommitteeProgress;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class CommitteeProgressController extends Controller
{
    use ActsAsEmployee;

    /**
     * File a progress report on the committee, reported by the signed-in
     * employee.
     */
    public function store(CommitteeProgressStoreRequest $request): RedirectResponse
    {
        CommitteeProgress::create([
            ...$request->validated(),
            'reported_by' => $this->requireActingEmployeeId($request, 'summary'),
            // Unused column left by the scaffolding that cannot be null.
            'reported_by_id' => 0,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Progress report added successfully.')]);

        return back();
    }

    public function update(CommitteeProgressUpdateRequest $request, CommitteeProgress $committeeProgress): RedirectResponse
    {
        $committeeProgress->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Progress report updated successfully.')]);

        return back();
    }

    public function destroy(CommitteeProgress $committeeProgress): RedirectResponse
    {
        $committeeProgress->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Progress report removed successfully.')]);

        return back();
    }
}

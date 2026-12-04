<?php

namespace App\Http\Controllers;

use App\Http\Requests\CommitteeTaskStoreRequest;
use App\Http\Requests\CommitteeTaskUpdateRequest;
use App\Models\CommitteeTask;
use App\Models\CommitteeTaskProgress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CommitteeTaskController extends Controller
{
    public function store(CommitteeTaskStoreRequest $request): RedirectResponse
    {
        CommitteeTask::create([
            ...$request->validated(),
            'completion_percentage' => $request->input('completion_percentage') ?? 0,
            // Unused columns left by the scaffolding that cannot be null.
            'parent_id_id' => 0,
            'assigned_to_id' => 0,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Task created successfully.')]);

        return back();
    }

    public function update(CommitteeTaskUpdateRequest $request, CommitteeTask $committeeTask): RedirectResponse
    {
        $committeeTask->update([
            ...$request->validated(),
            'completion_percentage' => $request->input('completion_percentage') ?? 0,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Task updated successfully.')]);

        return back();
    }

    /**
     * Delete a task with its progress updates. Its subtasks are kept as
     * top-level tasks.
     */
    public function destroy(CommitteeTask $committeeTask): RedirectResponse
    {
        DB::transaction(function () use ($committeeTask): void {
            CommitteeTaskProgress::query()->where('committee_task_id', $committeeTask->id)->delete();
            CommitteeTask::query()->where('parent_id', $committeeTask->id)->update(['parent_id' => null]);
            $committeeTask->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Task deleted successfully.')]);

        return back();
    }
}

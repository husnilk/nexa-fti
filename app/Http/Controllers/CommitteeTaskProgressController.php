<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ActsAsEmployee;
use App\Http\Requests\CommitteeTaskProgressStoreRequest;
use App\Http\Requests\CommitteeTaskProgressUpdateRequest;
use App\Models\CommitteeTask;
use App\Models\CommitteeTaskProgress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CommitteeTaskProgressController extends Controller
{
    use ActsAsEmployee;

    /**
     * Log progress on a task, made by the signed-in employee. The task takes
     * on the reported percentage, and its status follows.
     */
    public function store(CommitteeTaskProgressStoreRequest $request): RedirectResponse
    {
        $employeeId = $this->requireActingEmployeeId($request, 'description');

        DB::transaction(function () use ($request, $employeeId): void {
            $progress = CommitteeTaskProgress::create([
                ...$request->validated(),
                'created_by' => $employeeId,
                // Unused column left by the scaffolding that cannot be null.
                'created_by_id' => 0,
            ]);

            $this->syncTask($progress->committeeTask, (float) $progress->progress_percentage);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Progress logged successfully.')]);

        return back();
    }

    public function update(CommitteeTaskProgressUpdateRequest $request, CommitteeTaskProgress $committeeTaskProgress): RedirectResponse
    {
        DB::transaction(function () use ($request, $committeeTaskProgress): void {
            $committeeTaskProgress->update($request->validated());

            $latest = CommitteeTaskProgress::query()
                ->where('committee_task_id', $committeeTaskProgress->committee_task_id)
                ->orderByDesc('progress_date')
                ->orderByDesc('created_at')
                ->first();

            if ($latest?->is($committeeTaskProgress)) {
                $this->syncTask($committeeTaskProgress->committeeTask, (float) $committeeTaskProgress->progress_percentage);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Progress updated successfully.')]);

        return back();
    }

    public function destroy(CommitteeTaskProgress $committeeTaskProgress): RedirectResponse
    {
        $committeeTaskProgress->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Progress removed successfully.')]);

        return back();
    }

    /**
     * Carry the latest reported percentage onto the task: full progress
     * completes it, and any progress starts an open task.
     */
    private function syncTask(CommitteeTask $task, float $percentage): void
    {
        $status = match (true) {
            $task->status === 'cancelled' => 'cancelled',
            $percentage >= 100 => 'completed',
            $percentage > 0 => 'in_progress',
            default => $task->status === 'completed' ? 'in_progress' : $task->status,
        };

        $task->update(['completion_percentage' => $percentage, 'status' => $status]);
    }
}

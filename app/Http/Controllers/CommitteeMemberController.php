<?php

namespace App\Http\Controllers;

use App\Http\Requests\CommitteeMemberStoreRequest;
use App\Http\Requests\CommitteeMemberUpdateRequest;
use App\Models\CommitteeMember;
use App\Models\CommitteeTask;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CommitteeMemberController extends Controller
{
    public function store(CommitteeMemberStoreRequest $request): RedirectResponse
    {
        $data = $request->validated();

        CommitteeMember::create([
            ...$data,
            // A staff member is named by their record, an outsider by name.
            'external_name' => empty($data['user_id']) ? $data['external_name'] : null,
            'is_leader' => $request->boolean('is_leader'),
            // Unused column left by the scaffolding that cannot be null.
            'supervisor_id_id' => 0,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Member added successfully.')]);

        return back();
    }

    /**
     * Change a member's role, leadership and supervisor. Who the member is
     * stays fixed.
     */
    public function update(CommitteeMemberUpdateRequest $request, CommitteeMember $committeeMember): RedirectResponse
    {
        $committeeMember->update([
            ...$request->validated(),
            'is_leader' => $request->boolean('is_leader'),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Member updated successfully.')]);

        return back();
    }

    /**
     * Remove a member. Tasks assigned to them become unassigned and the
     * members they supervised lose their supervisor.
     */
    public function destroy(CommitteeMember $committeeMember): RedirectResponse
    {
        DB::transaction(function () use ($committeeMember): void {
            CommitteeTask::query()->where('assigned_to', $committeeMember->id)->update(['assigned_to' => null]);
            CommitteeMember::query()->where('supervisor_id', $committeeMember->id)->update(['supervisor_id' => null]);
            $committeeMember->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Member removed successfully.')]);

        return back();
    }
}

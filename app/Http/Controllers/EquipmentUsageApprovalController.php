<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ActsAsEmployee;
use App\Models\EquipmentUsage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class EquipmentUsageApprovalController extends Controller
{
    use ActsAsEmployee;

    /**
     * Approve a waiting loan and hand the equipment over, which puts it in
     * use. Refused when the equipment has meanwhile gone to someone else.
     */
    public function approve(Request $request, EquipmentUsage $equipmentUsage): RedirectResponse
    {
        Gate::authorize('approve', EquipmentUsage::class);

        $validated = $request->validate(['notes' => ['nullable', 'string', 'max:1000']]);

        if ($refusal = $this->refusalFor($request, $equipmentUsage)) {
            return $refusal;
        }

        if ($equipmentUsage->equipment->status !== 'available') {
            return $this->refuse(__('This equipment is no longer available. Reject the request or wait until it is returned.'));
        }

        $approverId = $this->actingEmployeeId($request);

        DB::transaction(function () use ($equipmentUsage, $approverId, $validated) {
            $equipmentUsage->update([
                'status' => 'approved',
                'approved_by' => $approverId,
                'actual_start_date' => now(),
            ]);

            $equipmentUsage->equipment->update(['status' => 'in_use']);

            $equipmentUsage->equipmentUsageApprovals()->create([
                'approver_id' => $approverId,
                'level' => 1,
                'status' => 'approved',
                'notes' => $validated['notes'] ?? null,
                'approved_at' => now(),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment loan approved.')]);

        return back();
    }

    /**
     * Reject a waiting loan, with the reason.
     */
    public function reject(Request $request, EquipmentUsage $equipmentUsage): RedirectResponse
    {
        Gate::authorize('approve', EquipmentUsage::class);

        $validated = $request->validate(['notes' => ['required', 'string', 'max:1000']]);

        if ($refusal = $this->refusalFor($request, $equipmentUsage)) {
            return $refusal;
        }

        $approverId = $this->actingEmployeeId($request);

        DB::transaction(function () use ($equipmentUsage, $approverId, $validated) {
            $equipmentUsage->update(['status' => 'rejected']);

            $equipmentUsage->equipmentUsageApprovals()->create([
                'approver_id' => $approverId,
                'level' => 1,
                'status' => 'rejected',
                'notes' => $validated['notes'],
                'approved_at' => now(),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment loan rejected.')]);

        return back();
    }

    /**
     * Why a decision cannot be recorded: the loan was already decided, or the
     * account has no employee record to sign the decision with.
     */
    private function refusalFor(Request $request, EquipmentUsage $equipmentUsage): ?RedirectResponse
    {
        if ($equipmentUsage->status !== 'requested') {
            return $this->refuse(__('Only requested loans can be approved or rejected.'));
        }

        if ($this->actingEmployeeId($request) === null) {
            return $this->refuse(__('Your account is not linked to an employee record.'));
        }

        return null;
    }

    private function refuse(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'error', 'message' => $message]);

        return back();
    }
}

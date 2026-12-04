<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\LeaveType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class LeaveTypeController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:leave.view')->only(['index']);
        $this->middleware('permission:leave.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Every leave type with how many requests and balances use it, so the page
     * can tell which ones are safe to delete.
     */
    public function index(): Response
    {
        return Inertia::render('leave-types/index', [
            'leaveTypes' => LeaveType::query()
                ->withCount(['leaveRequests', 'leaveBalances'])
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        LeaveType::create($this->validated($request));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave type created successfully.')]);

        return back();
    }

    public function update(Request $request, LeaveType $leaveType): RedirectResponse
    {
        $leaveType->update($this->validated($request, $leaveType));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave type updated successfully.')]);

        return back();
    }

    /**
     * Delete a leave type nobody has used yet. Deleting one in use would take its
     * leave requests with it, so that is refused.
     */
    public function destroy(LeaveType $leaveType): RedirectResponse
    {
        if ($leaveType->leaveRequests()->exists() || $leaveType->leaveBalances()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This leave type is used by leave requests or balances and cannot be deleted.')]);

            return redirect()->route('leave-types.index');
        }

        $leaveType->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Leave type deleted successfully.')]);

        return redirect()->route('leave-types.index');
    }

    /**
     * The maximum quota, e.g. annual leave carried over from earlier years,
     * may not be below the default quota. The rollover quota is how much of an
     * unused quota may be carried over to the next year.
     *
     * @return array{name: string, code: string, description: ?string, default_quota: int, unit_quota: string, max_quota: int, rollover_quota: int, requires_attachment: bool}
     */
    private function validated(Request $request, ?LeaveType $leaveType = null): array
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => ['required', 'string', 'max:50', Rule::unique('leave_types', 'code')->ignore($leaveType)],
            'description' => ['nullable', 'string'],
            'default_quota' => ['required', 'integer', 'min:0'],
            'unit_quota' => ['required', Rule::in(LeaveType::QUOTA_UNITS)],
            'max_quota' => ['required', 'integer', 'gte:default_quota'],
            'rollover_quota' => ['required', 'integer', 'min:0'],
            'requires_attachment' => ['boolean'],
        ]);

        return [
            ...$validated,
            'description' => $validated['description'] ?? null,
            'requires_attachment' => $request->boolean('requires_attachment'),
        ];
    }
}

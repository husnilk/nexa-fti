<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEmployeeTransferRequest;
use App\Models\Employee;
use App\Models\EmployeeTransfer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class EmployeeTransferController extends Controller
{
    /**
     * Transfers into the user's organizations (requested by them) and out of
     * them (waiting for their decision), plus what is needed to request one.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', EmployeeTransfer::class);

        $user = $request->user();
        $ownOrganization = $user->employee?->organization;

        // Every transfer is listed; the direction is read from the user's own organization.
        $ownIds = $ownOrganization ? [$ownOrganization->id] : [];

        $transfers = EmployeeTransfer::query()
            ->with([
                'employee:id,name,emp_number',
                'originalOrganization:id,name',
                'destinationOrganization:id,name',
                'requester:id,name',
                'approver:id,name',
                'rejecter:id,name',
            ])
            ->latest('requested_at')
            ->get()
            ->each(fn (EmployeeTransfer $transfer) => $transfer->setAttribute('direction', in_array($transfer->destination_organization_id, $ownIds, true) ? 'outgoing' : 'incoming')
                ->setAttribute('can', [
                    'decide' => $user->can('decide', $transfer),
                    'cancel' => $user->can('cancel', $transfer),
                ]));

        return Inertia::render('employee-transfers/index', [
            'transfers' => $transfers,
            'destination' => $ownOrganization?->only(['id', 'name']),
            'employees' => $user->can('create', EmployeeTransfer::class)
                ? $this->transferableEmployees($ownOrganization->id)
                : [],
            'can' => ['create' => $user->can('create', EmployeeTransfer::class)],
        ]);
    }

    public function store(StoreEmployeeTransferRequest $request): RedirectResponse
    {
        $employee = Employee::findOrFail($request->validated('employee_id'));

        EmployeeTransfer::create([
            ...$request->validated(),
            'original_organization_id' => $employee->organization_id,
            'destination_organization_id' => $request->user()->employee->organization_id,
            'requested_by' => $request->user()->id,
            'requested_at' => now(),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Transfer request for :name has been sent.', ['name' => $employee->name])]);

        return redirect()->route('employee-transfers.index');
    }

    public function approve(Request $request, EmployeeTransfer $employeeTransfer): RedirectResponse
    {
        Gate::authorize('decide', $employeeTransfer);

        $employeeTransfer->approve($request->user());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Transfer approved. The employee now belongs to :organization.', [
            'organization' => $employeeTransfer->destinationOrganization->name,
        ])]);

        return redirect()->route('employee-transfers.index');
    }

    public function reject(Request $request, EmployeeTransfer $employeeTransfer): RedirectResponse
    {
        Gate::authorize('decide', $employeeTransfer);

        $validated = $request->validate([
            'rejected_reason' => ['required', 'string', 'max:1000'],
        ]);

        $employeeTransfer->reject($request->user(), $validated['rejected_reason']);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Transfer request rejected.')]);

        return redirect()->route('employee-transfers.index');
    }

    public function cancel(EmployeeTransfer $employeeTransfer): RedirectResponse
    {
        Gate::authorize('cancel', $employeeTransfer);

        $employeeTransfer->cancel();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Transfer request cancelled.')]);

        return redirect()->route('employee-transfers.index');
    }

    /**
     * Employees in other organizations without an open transfer request.
     *
     * @return Collection<int, Employee>
     */
    private function transferableEmployees(string $destinationId)
    {
        return Employee::query()
            ->whereNotNull('organization_id')
            ->where('organization_id', '!=', $destinationId)
            ->whereDoesntHave('transfers', fn ($query) => $query->pending())
            ->with('organization:id,name')
            ->orderBy('name')
            ->get(['id', 'name', 'emp_number', 'organization_id']);
    }
}

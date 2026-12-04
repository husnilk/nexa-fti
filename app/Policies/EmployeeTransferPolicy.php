<?php

namespace App\Policies;

use App\Models\EmployeeTransfer;
use App\Models\User;

/**
 * Employee transfers (mutasi) are handled by hr.manage holders. The requesting
 * side pulls an employee into its own organization; any other hr.manage holder
 * approves or rejects it, and the requester can cancel while it is pending.
 */
class EmployeeTransferPolicy
{
    public const MANAGE_PERMISSION = 'hr.manage';

    public function viewAny(User $user): bool
    {
        return $user->hasPermissionTo(self::MANAGE_PERMISSION);
    }

    /**
     * Requests always target the requester's own organization, so they need one.
     */
    public function create(User $user): bool
    {
        return $user->hasPermissionTo(self::MANAGE_PERMISSION)
            && $user->employee?->organization_id !== null;
    }

    /**
     * Approve or reject. Requesters never decide on their own request.
     */
    public function decide(User $user, EmployeeTransfer $transfer): bool
    {
        return $user->hasPermissionTo(self::MANAGE_PERMISSION)
            && $transfer->isPending()
            && $transfer->requested_by !== $user->id;
    }

    /**
     * Only the requester withdraws a request, and only while it is pending.
     */
    public function cancel(User $user, EmployeeTransfer $transfer): bool
    {
        return $user->hasPermissionTo(self::MANAGE_PERMISSION)
            && $transfer->isPending()
            && $transfer->requested_by === $user->id;
    }
}

<?php

namespace App\Policies;

use App\Models\EquipmentMaintenanceRequest;
use App\Models\User;

class EquipmentMaintenanceRequestPolicy
{
    /**
     * Permissions that let someone report a problem with a piece of equipment.
     *
     * @var list<string>
     */
    public const REPORTER_PERMISSIONS = [
        'equipment.maintenance-request',
        'equipment.view',
        'equipment.borrow',
        'equipment.manage',
        'maintenance.manage',
    ];

    /**
     * Whether the user handles maintenance: they respond to requests and log the work.
     */
    public function manage(User $user): bool
    {
        return $user->can('maintenance.manage') || $user->can('equipment.manage');
    }

    /**
     * Whether the user sees everyone's requests rather than only their own.
     */
    public function viewEvery(User $user): bool
    {
        return $user->can('maintenance.view') || $this->manage($user);
    }

    public function viewAny(User $user): bool
    {
        return $user->canAny([...self::REPORTER_PERMISSIONS, 'maintenance.view']);
    }

    public function view(User $user, EquipmentMaintenanceRequest $request): bool
    {
        return $this->isReporter($user, $request) || $this->viewEvery($user);
    }

    public function create(User $user): bool
    {
        return $user->canAny(self::REPORTER_PERMISSIONS);
    }

    public function update(User $user, EquipmentMaintenanceRequest $request): bool
    {
        return $request->status === 'open' && ($this->isReporter($user, $request) || $this->manage($user));
    }

    public function delete(User $user, EquipmentMaintenanceRequest $request): bool
    {
        return ($this->isReporter($user, $request) && $request->status === 'open') || $this->manage($user);
    }

    public function respond(User $user, EquipmentMaintenanceRequest $request): bool
    {
        return $this->manage($user) && $request->status === 'open';
    }

    public function addActivity(User $user, EquipmentMaintenanceRequest $request): bool
    {
        return $this->manage($user) && $request->status === 'in_progress';
    }

    public function verify(User $user, EquipmentMaintenanceRequest $request): bool
    {
        return $this->isReporter($user, $request) && $request->status === 'resolved';
    }

    private function isReporter(User $user, EquipmentMaintenanceRequest $request): bool
    {
        return $user->id === $request->reported_by_id;
    }
}

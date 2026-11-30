<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionsSeeder extends Seeder
{
    /**
     * What the Self-Service menu is gated on: My Leave Requests and My Overtime
     * Requests need "personal.manage", the two approval pages their own permission.
     *
     * @var array<string, string>
     */
    public const SELF_SERVICE_PERMISSIONS = [
        'personal.view' => 'View own leave and overtime requests',
        'personal.manage' => 'Submit and manage own leave and overtime requests',
        'leave.approval' => 'Approve or reject leave requests assigned to the employee',
        'overtime.approval' => 'Approve or reject overtime requests',
    ];

    /**
     * Self-service permissions every employee gets through the "user" role.
     * Leave approvers are picked per request from all employees, so anyone may
     * need to act on one; overtime approval is granted to chosen roles only.
     *
     * @var list<string>
     */
    public const EMPLOYEE_SELF_SERVICE_PERMISSIONS = ['personal.view', 'personal.manage', 'leave.approval'];

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $abilities = ['view', 'manage'];
        $modules = ['account', 'organizations', 'employment', 'hr', 'students', 'research', 'leave', 'overtime', 'community_service', 'publication', 'inventory', 'building', 'room', 'equipment', 'document', 'meeting', 'event', 'assignment', 'training', 'personal'];

        Permission::findOrCreate('maintenance.view', 'web');
        Permission::findOrCreate('maintenance.manage', 'web');
        Permission::findOrCreate('organization.view', 'web');
        Permission::findOrCreate('organization.manage', 'web');
        Permission::findOrCreate('equipment.disposal-view', 'web');
        Permission::findOrCreate('equipment.disposal-manage', 'web');
        Permission::findOrCreate('committee.view', 'web');
        Permission::findOrCreate('committee.manage', 'web');
        Permission::findOrCreate('room.request', 'web');
        Permission::findOrCreate('room.approval', 'web');
        Permission::findOrCreate('certification.manage', 'web');
        Permission::findOrCreate('hr.admin', 'web');

        foreach ($modules as $module) {
            foreach ($abilities as $ability) {
                Permission::firstOrCreate(
                    ['name' => "$module.$ability", 'guard_name' => 'web'],
                    ['category' => $module, 'description' => "$ability $module"]
                );
            }
        }

        $inventorySpecific = ['request', 'approval', 'issue', 'procurement', 'receipt'];
        foreach ($inventorySpecific as $permission) {
            Permission::findOrCreate("inventory.$permission", 'web');
        }

        foreach (self::SELF_SERVICE_PERMISSIONS as $name => $description) {
            Permission::updateOrCreate(
                ['name' => $name, 'guard_name' => 'web'],
                ['category' => Permission::categoryFor($name), 'description' => $description]
            );
        }

        // DatabaseSeeder runs without model events, so creating permissions above
        // did not reset the registrar's loaded list; reset it before looking them up.
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        Role::findOrCreate('user', 'web')->givePermissionTo(self::EMPLOYEE_SELF_SERVICE_PERMISSIONS);

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
    }
}

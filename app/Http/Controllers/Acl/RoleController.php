<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class RoleController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:account.view|account.manage')->only(['index', 'show']);
        $this->middleware('permission:account.manage')->only(['create', 'store', 'edit', 'update', 'destroy']);
    }

    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        return Inertia::render('roles/index', [
            'roles' => Role::with('permissions')->withCount('users')->orderBy('name')->get(),
            'permissions' => Permission::orderBy('name')->get(),
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        return Inertia::render('roles/create', [
            'permissions' => Permission::orderBy('category')->orderBy('name')->get(),
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('roles')],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['uuid', 'exists:permissions,uuid'],
        ]);

        $role = Role::create($request->only('name'));

        if ($request->has('permissions')) {
            $role->syncPermissions($request->input('permissions'));
        }

        return redirect()->route('roles.show', $role)->with('toast', [
            'type' => 'success',
            'message' => __('Role created.'),
        ]);
    }

    /**
     * The role with its permissions and the users that hold it.
     */
    public function show(Role $role)
    {
        return Inertia::render('roles/show', [
            'role' => $role->load(['permissions' => fn ($query) => $query->orderBy('category')->orderBy('name')]),
            'users' => $role->users()
                ->orderBy('name')
                ->get(['users.id', 'users.name', 'users.email', 'users.is_active']),
        ]);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Role $role)
    {
        return Inertia::render('roles/edit', [
            'role' => $role->load('permissions'),
            'permissions' => Permission::orderBy('category')->orderBy('name')->get(),
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Role $role)
    {
        $request->validate([
            'name' => [
                'required', 'string', 'max:255', Rule::unique('roles')->ignore($role, 'uuid'),
                Rule::when($role->isProtected(), [Rule::in([$role->name])]),
            ],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['uuid', 'exists:permissions,uuid'],
        ], [
            'name.in' => __('Built-in roles cannot be renamed.'),
        ]);

        $role->update($request->only('name'));

        $role->syncPermissions($request->input('permissions', []));

        return redirect()->route('roles.show', $role)->with('toast', [
            'type' => 'success',
            'message' => __('Role updated.'),
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Role $role)
    {
        if ($role->isProtected()) {
            return redirect()->back(fallback: route('roles.index'))->withErrors([
                'role' => __('The :name role is built in and cannot be deleted.', ['name' => $role->name]),
            ]);
        }

        $role->delete();

        return redirect()->route('roles.index');
    }
}

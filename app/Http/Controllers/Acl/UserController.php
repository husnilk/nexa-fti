<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:account.view|account.manage')->only(['index', 'show']);
        $this->middleware('permission:account.manage')->only(['store', 'update', 'toggleStatus', 'destroy']);
    }

    /**
     * The user list, a page at a time, searched and filtered by status on the server.
     *
     * The counts cover every user matching the search, whatever the status
     * filter, so the status tabs keep their totals.
     */
    public function index(Request $request): Response
    {
        $search = $request->string('search')->trim()->value();
        $status = in_array($request->input('status'), ['active', 'inactive'], true) ? $request->input('status') : 'all';
        $perPage = $this->perPage($request);

        $base = User::query()->when($search !== '', function (Builder $query) use ($search) {
            $query->where(function (Builder $query) use ($search) {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        });

        $users = (clone $base)
            ->when($status !== 'all', fn (Builder $query) => $query->where('is_active', $status === 'active'))
            ->with('roles:uuid,name')
            ->latest()
            ->paginate($perPage, ['id', 'name', 'email', 'is_active', 'created_at'])
            ->withQueryString()
            ->through(fn (User $user) => [
                ...$user->only(['id', 'name', 'email', 'is_active', 'created_at']),
                'roles' => $user->roles->map(fn (Role $role) => self::roleOption($role))->values(),
            ]);

        return Inertia::render('users/index', [
            'users' => $users,
            'counts' => [
                'total' => (clone $base)->count(),
                'active' => (clone $base)->where('is_active', true)->count(),
                'with_roles' => (clone $base)->whereHas('roles')->count(),
            ],
            'roles' => self::roleOptions(),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search !== '' ? $search : null,
                'status' => $status,
                'per_page' => $perPage,
            ],
        ]);
    }

    /**
     * Display the specified resource.
     */
    public function show(User $user): Response
    {
        return Inertia::render('users/show', [
            'user' => [
                ...$user->toArray(),
                'roles' => $user->roles->map(fn (Role $role) => self::roleOption($role))->values(),
            ],
            'roles' => self::roleOptions(),
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreUserRequest $request): RedirectResponse
    {
        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'is_active' => $request->is_active,
        ]);

        $user->syncRoles($request->input('roles', []));

        return redirect()->back(fallback: route('users.index'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateUserRequest $request, User $user): RedirectResponse
    {
        $user->update([
            'name' => $request->name,
            'email' => $request->email,
            'is_active' => $request->is_active,
        ]);

        if ($request->filled('password')) {
            $user->update([
                'password' => Hash::make($request->password),
            ]);
        }

        $user->syncRoles($request->input('roles', []));

        return redirect()->back(fallback: route('users.index'));
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(User $user): RedirectResponse
    {
        $user->delete();

        return redirect()->route('users.index');
    }

    /**
     * Toggle the user's active status.
     */
    public function toggleStatus(User $user): RedirectResponse
    {
        $user->update([
            'is_active' => ! $user->is_active,
        ]);

        return redirect()->back();
    }

    /**
     * Every role, as the user form lists them.
     *
     * @return Collection<int, array{id: string, name: string}>
     */
    private static function roleOptions(): Collection
    {
        return Role::query()->orderBy('name')->get(['uuid', 'name'])
            ->map(fn (Role $role) => self::roleOption($role));
    }

    /**
     * A role keyed by its uuid, the roles table's primary key.
     *
     * @return array{id: string, name: string}
     */
    private static function roleOption(Role $role): array
    {
        return ['id' => $role->uuid, 'name' => $role->name];
    }
}

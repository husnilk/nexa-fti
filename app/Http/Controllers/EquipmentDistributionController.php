<?php

namespace App\Http\Controllers;

use App\Http\Requests\EquipmentDistributionStoreRequest;
use App\Http\Requests\EquipmentDistributionUpdateRequest;
use App\Models\Employee;
use App\Models\Equipment;
use App\Models\EquipmentDistribution;
use App\Models\Room;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EquipmentDistributionController extends Controller
{
    /**
     * Equipment handed to employees and rooms, newest first. Equipment
     * managers see every distribution; everyone else sees the ones they
     * receive. Searchable by equipment and recipient, filterable by status.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $managesAll = $user->can('equipment.manage');
        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), EquipmentDistribution::STATUSES, true) ? $request->query('status') : '';

        $visible = fn (): Builder => EquipmentDistribution::query()
            ->when(! $managesAll, fn (Builder $query) => $query->receivedBy($user));

        $distributions = $visible()
            ->with($this->listRelations())
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->whereHas('equipment', fn (Builder $query) => $query
                    ->where('equipment_number', 'like', "%{$search}%")
                    ->orWhere('serial_number', 'like', "%{$search}%")
                    ->orWhereHas('equipmentModel', fn (Builder $query) => $query
                        ->where('model_name', 'like', "%{$search}%")
                        ->orWhere('brand', 'like', "%{$search}%")))
                ->orWhereHas('employee', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))
                ->orWhereHas('room', fn (Builder $query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%"))))
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->latest('assigned_date')
            ->latest()
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (EquipmentDistribution $distribution) => $this->withAbilities($distribution, $user));

        return Inertia::render('equipment/distributions/index', [
            'distributions' => $distributions,
            'summary' => [
                'pending' => $visible()->where('status', 'pending')->count(),
                'accepted' => $visible()->where('status', 'accepted')->count(),
                'returned' => $visible()->where('status', 'returned')->count(),
                'rejected' => $visible()->where('status', 'rejected')->count(),
            ],
            'options' => $managesAll ? $this->formOptions() : null,
            'canManage' => $managesAll,
            'statuses' => EquipmentDistribution::STATUSES,
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'per_page' => $perPage],
        ]);
    }

    /**
     * Hand a free piece of equipment to an employee or a room. It waits for
     * the recipient to accept it.
     */
    public function store(EquipmentDistributionStoreRequest $request): RedirectResponse
    {
        $this->ensureEquipmentIsFree($request->string('equipment_id')->toString());

        EquipmentDistribution::create([...$request->validated(), 'status' => 'pending']);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment distributed successfully.')]);

        return back();
    }

    /**
     * A distribution with its equipment and recipient, and what the signed-in
     * user may do with it. Only managers and the recipient may open it.
     */
    public function show(Request $request, EquipmentDistribution $equipmentDistribution): Response
    {
        $user = $request->user();
        $managesAll = $user->can('equipment.manage');

        $equipmentDistribution->load($this->listRelations());

        abort_unless($managesAll || $equipmentDistribution->isReceivedBy($user), 403);

        return Inertia::render('equipment/distributions/show', [
            'distribution' => $this->withAbilities($equipmentDistribution, $user),
            'options' => $managesAll && $equipmentDistribution->status === 'pending'
                ? $this->formOptions($equipmentDistribution->equipment_id)
                : null,
        ]);
    }

    public function update(EquipmentDistributionUpdateRequest $request, EquipmentDistribution $equipmentDistribution): RedirectResponse
    {
        if ($equipmentDistribution->status !== 'pending') {
            return $this->refuse(__('Only pending distributions can be updated.'));
        }

        $this->ensureEquipmentIsFree($request->string('equipment_id')->toString(), $equipmentDistribution);

        $equipmentDistribution->update([
            ...$request->validated(),
            'employee_id' => $request->validated('employee_id'),
            'room_id' => $request->validated('room_id'),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Distribution updated successfully.')]);

        return back();
    }

    public function destroy(EquipmentDistribution $equipmentDistribution): RedirectResponse
    {
        if (! in_array($equipmentDistribution->status, ['pending', 'rejected'], true)) {
            return $this->refuse(__('Only pending or rejected distributions can be deleted.'));
        }

        $equipmentDistribution->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Distribution deleted successfully.')]);

        return to_route('equipment-distributions.index');
    }

    /**
     * The recipient takes the equipment, which puts it in use.
     */
    public function accept(Request $request, EquipmentDistribution $equipmentDistribution): RedirectResponse
    {
        if (! $equipmentDistribution->isReceivedBy($request->user())) {
            return $this->refuse(__('You are not authorized to accept this equipment.'));
        }

        if ($equipmentDistribution->status !== 'pending') {
            return $this->refuse(__('This distribution is not in pending state.'));
        }

        if ($equipmentDistribution->equipment->status !== 'available') {
            return $this->refuse(__('This equipment is no longer available.'));
        }

        DB::transaction(function () use ($equipmentDistribution) {
            $equipmentDistribution->update(['status' => 'accepted']);
            $equipmentDistribution->equipment->update(['status' => 'in_use']);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment accepted successfully.')]);

        return back();
    }

    /**
     * The recipient turns the equipment down and says why.
     */
    public function reject(Request $request, EquipmentDistribution $equipmentDistribution): RedirectResponse
    {
        if (! $equipmentDistribution->isReceivedBy($request->user())) {
            return $this->refuse(__('You are not authorized to reject this equipment.'));
        }

        if ($equipmentDistribution->status !== 'pending') {
            return $this->refuse(__('This distribution is not in pending state.'));
        }

        $validated = $request->validate(['notes' => ['required', 'string', 'max:1000']]);

        $equipmentDistribution->update([
            'status' => 'rejected',
            'notes' => $validated['notes'],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment rejected successfully.')]);

        return back();
    }

    /**
     * Accepted equipment comes back, recorded by the recipient or an equipment
     * manager, and is available again.
     */
    public function return(Request $request, EquipmentDistribution $equipmentDistribution): RedirectResponse
    {
        $user = $request->user();

        if (! $equipmentDistribution->isReceivedBy($user) && ! $user->can('equipment.manage')) {
            return $this->refuse(__('You are not authorized to return this equipment.'));
        }

        if ($equipmentDistribution->status !== 'accepted') {
            return $this->refuse(__('Only accepted equipment can be returned.'));
        }

        DB::transaction(function () use ($equipmentDistribution) {
            $equipmentDistribution->update([
                'status' => 'returned',
                'returned_date' => now(),
            ]);

            $equipmentDistribution->equipment()->where('status', 'in_use')->update(['status' => 'available']);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment returned successfully.')]);

        return back();
    }

    /**
     * @return array<int|string, mixed>
     */
    private function listRelations(): array
    {
        return [
            'equipment:id,equipment_model_id,equipment_number,serial_number,condition,status',
            'equipment.equipmentModel:id,model_name,brand',
            'employee:id,name,emp_number',
            'room:id,name,code,responsible_employee_id',
            'room.responsibleEmployee:id,name',
        ];
    }

    /**
     * Attach what the user may do with the distribution in its current status.
     */
    private function withAbilities(EquipmentDistribution $distribution, User $user): EquipmentDistribution
    {
        $manages = $user->can('equipment.manage');
        $receives = $distribution->isReceivedBy($user);

        return $distribution->setAttribute('can', [
            'respond' => $receives && $distribution->status === 'pending',
            'return' => ($receives || $manages) && $distribution->status === 'accepted',
            'edit' => $manages && $distribution->status === 'pending',
            'delete' => $manages && in_array($distribution->status, ['pending', 'rejected'], true),
        ]);
    }

    /**
     * What the distribution form offers: equipment that is free to hand out
     * (plus the one being edited), employees and rooms.
     *
     * @return array{equipment: Collection<int, array<string, mixed>>, employees: Collection<int, Employee>, rooms: Collection<int, Room>}
     */
    private function formOptions(?string $includeEquipmentId = null): array
    {
        return [
            'equipment' => Equipment::query()
                ->with('equipmentModel:id,model_name,brand')
                ->where(fn (Builder $query) => $query
                    ->where(fn (Builder $query) => $query
                        ->where('status', 'available')
                        ->whereDoesntHave('equipmentDistributions', fn (Builder $query) => $query
                            ->whereIn('status', EquipmentDistribution::OPEN_STATUSES)))
                    ->when($includeEquipmentId, fn (Builder $query) => $query->orWhere('id', $includeEquipmentId)))
                ->orderBy('equipment_number')
                ->get(['id', 'equipment_model_id', 'equipment_number', 'serial_number'])
                ->map(fn (Equipment $equipment): array => [
                    'id' => $equipment->id,
                    'equipment_number' => $equipment->equipment_number,
                    'serial_number' => $equipment->serial_number,
                    'model' => trim(($equipment->equipmentModel?->brand ?? '').' '.($equipment->equipmentModel?->model_name ?? '')),
                ]),
            'employees' => Employee::query()->orderBy('name')->get(['id', 'name', 'emp_number']),
            'rooms' => Room::query()->orderBy('name')->get(['id', 'name', 'code']),
        ];
    }

    /**
     * Refuse equipment that is not available, or already promised to or held
     * by another recipient.
     *
     * @throws ValidationException
     */
    private function ensureEquipmentIsFree(string $equipmentId, ?EquipmentDistribution $except = null): void
    {
        if ($except?->equipment_id === $equipmentId) {
            return;
        }

        $equipment = Equipment::query()->findOrFail($equipmentId);

        if ($equipment->status !== 'available') {
            throw ValidationException::withMessages([
                'equipment_id' => __('This equipment is not available.'),
            ]);
        }

        $taken = $equipment->equipmentDistributions()
            ->whereIn('status', EquipmentDistribution::OPEN_STATUSES)
            ->exists();

        if ($taken) {
            throw ValidationException::withMessages([
                'equipment_id' => __('This equipment is already distributed and waiting for or held by its recipient.'),
            ]);
        }
    }

    private function refuse(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'error', 'message' => $message]);

        return back();
    }
}

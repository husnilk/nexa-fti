<?php

namespace App\Http\Controllers;

use App\Http\Requests\EquipmentUsageStoreRequest;
use App\Http\Requests\EquipmentUsageUpdateRequest;
use App\Models\Equipment;
use App\Models\EquipmentUsage;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EquipmentUsageController extends Controller
{
    /**
     * Equipment loans, newest first. Equipment managers see everyone's;
     * borrowers see their own. Searchable by equipment, purpose or borrower
     * and filterable by status.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', EquipmentUsage::class);

        $user = $request->user();
        $seesAll = $user->can('equipment.manage');
        $search = trim((string) $request->query('search', ''));
        $perPage = $this->perPage($request);
        $status = in_array($request->query('status'), [...EquipmentUsage::STATUSES, 'overdue'], true)
            ? $request->query('status')
            : '';

        $visible = fn (): Builder => EquipmentUsage::query()
            ->when(! $seesAll, fn (Builder $query) => $query->where('borrower_id', $user->id));

        $usages = $visible()
            ->with($this->listRelations())
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('purpose', 'like', "%{$search}%")
                ->orWhereHas('equipment', fn (Builder $query) => $query
                    ->where('equipment_number', 'like', "%{$search}%")
                    ->orWhere('serial_number', 'like', "%{$search}%")
                    ->orWhereHas('equipmentModel', fn (Builder $query) => $query
                        ->where('model_name', 'like', "%{$search}%")
                        ->orWhere('brand', 'like', "%{$search}%")))
                ->when($seesAll, fn (Builder $query) => $query
                    ->orWhereHas('borrower', fn (Builder $query) => $query->where('name', 'like', "%{$search}%")))))
            ->when($status !== '', fn (Builder $query) => match ($status) {
                'overdue' => $query->overdue(),
                'approved', 'borrowed' => $query->onLoan(),
                default => $query->where('status', $status),
            })
            ->latest()
            ->paginate($perPage)
            ->appends($request->except(['page', 'create', 'equipment_id']))
            ->through(fn (EquipmentUsage $usage) => $this->withAbilities($usage, $user));

        return Inertia::render('equipment/usages/index', [
            'usages' => $usages,
            'summary' => [
                'requested' => $visible()->where('status', 'requested')->count(),
                'on_loan' => $visible()->onLoan()->count(),
                'overdue' => $visible()->overdue()->count(),
                'returned' => $visible()->where('status', 'returned')->count(),
            ],
            'equipment' => $user->can('create', EquipmentUsage::class) ? $this->borrowableEquipment() : [],
            'canSeeAll' => $seesAll,
            'canBorrow' => $user->can('create', EquipmentUsage::class),
            'statuses' => EquipmentUsage::STATUSES,
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => ['search' => $search, 'status' => $status, 'per_page' => $perPage],
        ]);
    }

    /**
     * The request form is a pop-up on the list; old links to this page open it.
     */
    public function create(Request $request): RedirectResponse
    {
        Gate::authorize('create', EquipmentUsage::class);

        return to_route('equipment-usages.index', array_filter([
            'create' => 1,
            'equipment_id' => $request->query('equipment_id'),
        ]));
    }

    /**
     * Ask to borrow a piece of available equipment. The request waits for an
     * equipment manager to approve it.
     */
    public function store(EquipmentUsageStoreRequest $request): RedirectResponse
    {
        Gate::authorize('create', EquipmentUsage::class);

        $user = $request->user();
        $equipmentId = $request->string('equipment_id')->toString();

        $this->ensureEquipmentIsAvailable($equipmentId);
        $this->ensureNoOpenRequest($user, $equipmentId);

        EquipmentUsage::create([
            ...$request->validated(),
            'borrower_id' => $user->id,
            'borrower_type' => 'employee',
            'status' => 'requested',
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment loan request submitted.')]);

        return back();
    }

    /**
     * A loan with its equipment, borrower and decision history, and what the
     * signed-in user may do with it.
     */
    public function show(Request $request, EquipmentUsage $equipmentUsage): Response
    {
        Gate::authorize('view', $equipmentUsage);

        $user = $request->user();

        $equipmentUsage->load([
            ...$this->listRelations(),
            'approvedBy:id,name',
            'equipmentUsageApprovals' => fn ($query) => $query->latest('approved_at')->latest(),
            'equipmentUsageApprovals.approver:id,name',
        ]);

        return Inertia::render('equipment/usages/show', [
            'usage' => $this->withAbilities($equipmentUsage, $user),
            'equipment' => $equipmentUsage->status === 'requested' && $user->can('update', $equipmentUsage)
                ? $this->borrowableEquipment($equipmentUsage->equipment_id)
                : [],
        ]);
    }

    public function update(EquipmentUsageUpdateRequest $request, EquipmentUsage $equipmentUsage): RedirectResponse
    {
        Gate::authorize('update', $equipmentUsage);

        if ($equipmentUsage->status !== 'requested') {
            return $this->refuse(__('Only requested loans can be updated.'));
        }

        $equipmentId = $request->string('equipment_id')->toString();

        if ($equipmentId !== $equipmentUsage->equipment_id) {
            $this->ensureEquipmentIsAvailable($equipmentId);
            $this->ensureNoOpenRequest($equipmentUsage->borrower, $equipmentId);
        }

        $equipmentUsage->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Loan request updated.')]);

        return back();
    }

    /**
     * Delete a loan and its decision history. A loan whose equipment is still
     * out has to be returned first.
     */
    public function destroy(EquipmentUsage $equipmentUsage): RedirectResponse
    {
        Gate::authorize('delete', $equipmentUsage);

        if ($equipmentUsage->isOnLoan()) {
            return $this->refuse(__('This equipment is still on loan. Record its return before deleting the loan.'));
        }

        DB::transaction(function () use ($equipmentUsage) {
            $equipmentUsage->equipmentUsageApprovals()->delete();
            $equipmentUsage->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Loan request deleted.')]);

        return to_route('equipment-usages.index');
    }

    /**
     * Record that borrowed equipment came back, which frees it again.
     */
    public function return(EquipmentUsage $equipmentUsage): RedirectResponse
    {
        Gate::authorize('view', $equipmentUsage);

        if (! $equipmentUsage->isOnLoan()) {
            return $this->refuse(__('This equipment is not currently on loan.'));
        }

        DB::transaction(function () use ($equipmentUsage) {
            $equipmentUsage->update([
                'status' => 'returned',
                'actual_return_date' => now(),
            ]);

            $equipmentUsage->equipment()->where('status', 'in_use')->update(['status' => 'available']);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Equipment returned successfully.')]);

        return back();
    }

    /**
     * @return list<string>
     */
    private function listRelations(): array
    {
        return [
            'equipment:id,equipment_model_id,equipment_number,serial_number,condition,status',
            'equipment.equipmentModel:id,model_name,brand',
            'borrower:id,name,email',
        ];
    }

    /**
     * Attach what the user may do with the loan in its current status.
     */
    private function withAbilities(EquipmentUsage $usage, User $user): EquipmentUsage
    {
        $requested = $usage->status === 'requested';

        return $usage->setAttribute('can', [
            'decide' => $requested && $user->can('approve', EquipmentUsage::class),
            'return' => $usage->isOnLoan() && $user->can('view', $usage),
            'edit' => $requested && $user->can('update', $usage),
            'delete' => ! $usage->isOnLoan() && $user->can('delete', $usage),
        ])->setAttribute('is_overdue', $usage->isOnLoan() && $usage->planned_return_date?->isPast());
    }

    /**
     * Equipment that can be requested: available pieces, plus the one a
     * request being edited already names.
     *
     * @return Collection<int, array{id: string, equipment_number: string, serial_number: ?string, model: string}>
     */
    private function borrowableEquipment(?string $includeId = null): Collection
    {
        return Equipment::query()
            ->with('equipmentModel:id,model_name,brand')
            ->where(fn (Builder $query) => $query
                ->where('status', 'available')
                ->when($includeId, fn (Builder $query) => $query->orWhere('id', $includeId)))
            ->orderBy('equipment_number')
            ->get(['id', 'equipment_model_id', 'equipment_number', 'serial_number'])
            ->map(fn (Equipment $equipment): array => [
                'id' => $equipment->id,
                'equipment_number' => $equipment->equipment_number,
                'serial_number' => $equipment->serial_number,
                'model' => trim(($equipment->equipmentModel?->brand ?? '').' '.($equipment->equipmentModel?->model_name ?? '')),
            ]);
    }

    /**
     * @throws ValidationException
     */
    private function ensureEquipmentIsAvailable(string $equipmentId): void
    {
        if (Equipment::query()->whereKey($equipmentId)->value('status') !== 'available') {
            throw ValidationException::withMessages([
                'equipment_id' => __('This equipment is not available.'),
            ]);
        }
    }

    /**
     * A borrower may have one request waiting per piece of equipment.
     *
     * @throws ValidationException
     */
    private function ensureNoOpenRequest(User $borrower, string $equipmentId): void
    {
        $waiting = EquipmentUsage::query()
            ->where('borrower_id', $borrower->id)
            ->where('equipment_id', $equipmentId)
            ->where('status', 'requested')
            ->exists();

        if ($waiting) {
            throw ValidationException::withMessages([
                'equipment_id' => __('You already have a request waiting for this equipment.'),
            ]);
        }
    }

    private function refuse(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'error', 'message' => $message]);

        return back();
    }
}

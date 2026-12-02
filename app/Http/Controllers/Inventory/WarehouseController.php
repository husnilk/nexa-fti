<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Warehouse;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WarehouseController extends Controller
{
    /**
     * Stock movements shown on a warehouse's page.
     */
    private const RECENT_TRANSACTIONS = 25;

    public function __construct()
    {
        $this->middleware('permission:inventory.manage')->only(['index', 'show', 'store', 'update', 'destroy']);
    }

    public function index(): Response
    {
        return Inertia::render('inventory/warehouses/index', [
            'warehouses' => Warehouse::query()
                ->with('organization:id,name')
                ->withCount('inventories')
                ->withSum('inventories', 'quantity')
                ->orderBy('name')
                ->get(),
            'organizations' => $this->organizationOptions(),
        ]);
    }

    /**
     * A warehouse with the stock it holds and its latest stock movements.
     */
    public function show(Warehouse $warehouse): Response
    {
        $warehouse->load('organization:id,name')
            ->loadCount('inventories')
            ->loadSum('inventories', 'quantity');

        return Inertia::render('inventory/warehouses/show', [
            'warehouse' => $warehouse,
            'stock' => $warehouse->inventories()
                ->with('item:id,name,code,unit,minimal_quantity')
                ->get(['id', 'warehouse_id', 'item_id', 'quantity', 'updated_at'])
                ->sortBy('item.name', SORT_NATURAL | SORT_FLAG_CASE)
                ->values(),
            'transactions' => $warehouse->inventoryTransactions()
                ->with('item:id,name,code,unit')
                ->latest('transaction_date')
                ->latest()
                ->limit(self::RECENT_TRANSACTIONS)
                ->get(['id', 'warehouse_id', 'item_id', 'type', 'quantity', 'balance_after', 'transaction_date', 'reference', 'notes']),
            'organizations' => $this->organizationOptions(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'organization_id' => 'required|exists:organizations,id',
            'code' => 'required|string|unique:warehouses,code',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'is_active' => 'required|boolean',
        ]);

        Warehouse::create($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Warehouse created successfully.')]);

        return back();
    }

    public function update(Request $request, Warehouse $warehouse): RedirectResponse
    {
        $validated = $request->validate([
            'organization_id' => 'required|exists:organizations,id',
            'code' => 'required|string|unique:warehouses,code,'.$warehouse->id.',id',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'is_active' => 'required|boolean',
        ]);

        $warehouse->update($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Warehouse updated successfully.')]);

        return back();
    }

    public function destroy(Warehouse $warehouse): RedirectResponse
    {
        $warehouse->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Warehouse deleted successfully.')]);

        return redirect()->route('inventory-warehouses.index');
    }

    /**
     * The organizations a warehouse can belong to, by name.
     *
     * @return Collection<int, Organization>
     */
    private function organizationOptions(): Collection
    {
        return Organization::query()->orderBy('name')->get(['id', 'name']);
    }
}

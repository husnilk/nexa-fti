<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Models\Inventory;
use App\Models\Item;
use App\Models\ItemCategory;
use App\Models\Warehouse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InventoryController extends Controller
{
    /**
     * @var list<string>
     */
    public const STOCK_FILTERS = ['low', 'out'];

    public function __construct()
    {
        $this->middleware('permission:inventory.manage')->only(['index']);
    }

    /**
     * Stock held in each warehouse, by item name, filtered by search,
     * warehouse, category and stock level. An item is low on stock when its
     * total across all warehouses is below its minimum.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $warehouse = (string) $request->input('warehouse', '');
        $category = (string) $request->input('category', '');
        $stock = in_array($request->input('stock'), self::STOCK_FILTERS, true) ? $request->input('stock') : '';
        $perPage = $this->perPage($request);

        $inventories = Inventory::query()
            ->select('inventories.*')
            ->selectRaw(Item::STOCK_TOTAL_SQL.' as item_total')
            ->join('items', 'items.id', '=', 'inventories.item_id')
            ->with(['item:id,item_category_id,name,code,unit,minimal_quantity,picture', 'item.itemCategory:id,name', 'warehouse:id,name,code'])
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('items.name', 'like', "%{$search}%")
                ->orWhere('items.code', 'like', "%{$search}%")))
            ->when($warehouse !== '', fn ($query) => $query->where('inventories.warehouse_id', $warehouse))
            ->when($category !== '', fn ($query) => $query->where('items.item_category_id', $category))
            ->when($stock === 'low', fn ($query) => $query
                ->where('items.minimal_quantity', '>', 0)
                ->whereRaw(Item::STOCK_TOTAL_SQL.' < items.minimal_quantity'))
            ->when($stock === 'out', fn ($query) => $query->where('inventories.quantity', 0))
            ->orderBy('items.name')
            ->orderBy('inventories.id')
            ->paginate($perPage)
            ->withQueryString()
            ->through(function (Inventory $inventory) {
                $inventory->item_total = (int) $inventory->item_total;

                return $inventory;
            });

        return Inertia::render('inventory/stock/index', [
            'inventories' => $inventories,
            'summary' => [
                'items_tracked' => Inventory::query()->distinct()->count('item_id'),
                'total_quantity' => (int) Inventory::query()->sum('quantity'),
                'low_stock' => Item::query()->belowMinimum()->count(),
                'warehouses' => Warehouse::count(),
            ],
            'warehouses' => Warehouse::query()->orderBy('name')->get(['id', 'name', 'code']),
            'categories' => ItemCategory::query()->orderBy('name')->get(['id', 'name']),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'warehouse' => $warehouse,
                'category' => $category,
                'stock' => $stock,
                'per_page' => $perPage,
            ],
        ]);
    }
}

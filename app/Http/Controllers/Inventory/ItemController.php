<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Models\InventoryProcurementItem;
use App\Models\InventoryRequestItem;
use App\Models\Item;
use App\Models\ItemCategory;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ItemController extends Controller
{
    /**
     * @var list<string>
     */
    public const STOCK_FILTERS = ['low', 'out'];

    public function __construct()
    {
        $this->middleware('permission:inventory.manage');
    }

    /**
     * Items by name with their stock across all warehouses, filtered by
     * search, category and stock level.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $category = (string) $request->input('category', '');
        $stock = in_array($request->input('stock'), self::STOCK_FILTERS, true) ? $request->input('stock') : '';
        $perPage = $this->perPage($request);

        $items = Item::query()
            ->with('itemCategory:id,name')
            ->withCount('variants')
            ->withSum('inventories as stock_total', 'quantity')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('code', 'like', "%{$search}%")
                ->orWhere('description', 'like', "%{$search}%")))
            ->when($category !== '', fn ($query) => $query->where('item_category_id', $category))
            ->when($stock === 'low', fn ($query) => $query->belowMinimum())
            ->when($stock === 'out', fn ($query) => $query->outOfStock())
            ->orderBy('name')
            ->paginate($perPage)
            ->withQueryString()
            ->through(function (Item $item) {
                $item->stock_total = (int) ($item->stock_total ?? 0);

                return $item;
            });

        return Inertia::render('inventory/items/index', [
            'items' => $items,
            'summary' => [
                'total' => Item::count(),
                'categories' => ItemCategory::count(),
                'low_stock' => Item::query()->belowMinimum()->count(),
                'out_of_stock' => Item::query()->outOfStock()->count(),
            ],
            'categories' => $this->categoryOptions(),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'category' => $category,
                'stock' => $stock,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateItem($request);

        DB::transaction(function () use ($request, $validated) {
            $variants = $validated['variants'] ?? [];
            unset($validated['variants'], $validated['remove_picture'], $validated['clear_variants']);

            if ($request->hasFile('picture')) {
                $validated['picture'] = $request->file('picture')->store('items', 'public');
            }

            $item = Item::create($validated);

            $this->syncVariants($item, $variants);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Item created successfully.')]);

        return back();
    }

    /**
     * An item with its variants, stock in each warehouse and the latest
     * procurement and request lines that mention it.
     */
    public function show(Item $item): Response
    {
        $item->load([
            'itemCategory:id,name',
            'variants' => fn ($query) => $query->orderBy('name'),
            'inventories' => fn ($query) => $query->with('warehouse:id,name,code')->orderByDesc('quantity'),
        ]);

        $procurementLines = InventoryProcurementItem::query()
            ->where('item_id', $item->id)
            ->with('inventoryProcurement:id,request_number,title,status,created_at')
            ->latest()
            ->limit(5)
            ->get(['id', 'inventory_procurement_id', 'item_id', 'quantity', 'created_at']);

        $requestLines = InventoryRequestItem::query()
            ->where('item_id', $item->id)
            ->with(['inventoryRequest:id,request_number,employee_id,request_date,status', 'inventoryRequest.employee:id,name'])
            ->latest()
            ->limit(5)
            ->get(['id', 'inventory_request_id', 'item_id', 'quantity', 'created_at']);

        return Inertia::render('inventory/items/show', [
            'item' => $item,
            'stockTotal' => (int) $item->inventories->sum('quantity'),
            'procurementLines' => $procurementLines,
            'requestLines' => $requestLines,
            'categories' => $this->categoryOptions(),
        ]);
    }

    public function update(Request $request, Item $item): RedirectResponse
    {
        $validated = $this->validateItem($request, $item);

        DB::transaction(function () use ($request, $validated, $item) {
            $variants = $validated['variants'] ?? [];
            unset($validated['variants'], $validated['remove_picture'], $validated['clear_variants']);

            if ($request->hasFile('picture')) {
                $this->deletePicture($item);
                $validated['picture'] = $request->file('picture')->store('items', 'public');
            } elseif ($request->boolean('remove_picture')) {
                $this->deletePicture($item);
                $validated['picture'] = null;
            } else {
                unset($validated['picture']);
            }

            $item->update($validated);

            if ($request->has('variants') || $request->boolean('clear_variants')) {
                $item->variants()->delete();
                $this->syncVariants($item, $variants);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Item updated successfully.')]);

        return back();
    }

    /**
     * Delete an item, its variants and its picture. An item that stock or any
     * procurement, request or stock-count line still points to is refused.
     */
    public function destroy(Item $item): RedirectResponse
    {
        if ($item->isInUse()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This item still has stock or transaction records and cannot be deleted.')]);

            return back();
        }

        DB::transaction(function () use ($item) {
            $item->variants()->delete();
            $item->delete();
        });

        $this->deletePicture($item);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Item deleted successfully.')]);

        return to_route('inventory-items.index');
    }

    /**
     * @return array<string, mixed>
     */
    private function validateItem(Request $request, ?Item $item = null): array
    {
        return $request->validate([
            'item_category_id' => ['required', 'exists:item_categories,id'],
            'name' => ['required', 'string', 'max:255'],
            'code' => ['required', 'string', 'max:50', Rule::unique('items', 'code')->ignore($item)],
            'unit' => ['required', 'string', 'max:50'],
            'minimal_quantity' => ['required', 'integer', 'min:0'],
            'description' => ['nullable', 'string'],
            'picture' => ['nullable', 'image', 'mimes:jpeg,png,jpg,webp,gif', 'max:2048'],
            'remove_picture' => ['nullable', 'boolean'],
            'clear_variants' => ['nullable', 'boolean'],
            'variants' => ['nullable', 'array'],
            'variants.*' => ['nullable', 'string', 'max:100'],
        ]);
    }

    /**
     * Create the given variant names, trimmed, without blanks or duplicates.
     *
     * @param  array<int, string|null>  $variants
     */
    private function syncVariants(Item $item, array $variants): void
    {
        collect($variants)
            ->map(fn ($name) => trim((string) $name))
            ->filter()
            ->unique(fn (string $name) => mb_strtolower($name))
            ->each(fn (string $name) => $item->variants()->create(['name' => $name]));
    }

    private function deletePicture(Item $item): void
    {
        if ($item->picture && Storage::disk('public')->exists($item->picture)) {
            Storage::disk('public')->delete($item->picture);
        }
    }

    /**
     * @return Collection<int, ItemCategory>
     */
    private function categoryOptions(): Collection
    {
        return ItemCategory::query()->orderBy('name')->get(['id', 'name']);
    }
}

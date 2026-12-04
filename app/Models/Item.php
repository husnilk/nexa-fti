<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Item extends Model
{
    use HasFactory, HasUuids;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'item_category_id',
        'name',
        'code',
        'unit',
        'minimal_quantity',
        'description',
        'picture',
    ];

    /**
     * SQL for an item's stock summed across every warehouse.
     */
    public const STOCK_TOTAL_SQL = '(select coalesce(sum(quantity), 0) from inventories where inventories.item_id = items.id)';

    /**
     * The accessors to append to the model's array form.
     *
     * @var list<string>
     */
    protected $appends = [
        'picture_url',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'item_category_id' => 'string',
        ];
    }

    /**
     * Get the public URL for the item picture.
     */
    public function getPictureUrlAttribute(): ?string
    {
        return $this->picture ? asset('storage/'.$this->picture) : null;
    }

    /**
     * Get the variants for the item.
     */
    public function variants(): HasMany
    {
        return $this->hasMany(ItemVariant::class);
    }

    public function inventories(): HasMany
    {
        return $this->hasMany(Inventory::class);
    }

    public function inventoryProcurementItems(): HasMany
    {
        return $this->hasMany(InventoryProcurementItem::class);
    }

    public function inventoryReceiptItems(): HasMany
    {
        return $this->hasMany(InventoryReceiptItem::class);
    }

    public function inventoryRequestDetails(): HasMany
    {
        return $this->hasMany(InventoryRequestDetail::class);
    }

    public function inventoryTransactions(): HasMany
    {
        return $this->hasMany(InventoryTransaction::class);
    }

    public function inventoryIssueItems(): HasMany
    {
        return $this->hasMany(InventoryIssueItem::class);
    }

    public function stockOpnameItems(): HasMany
    {
        return $this->hasMany(StockOpnameItem::class);
    }

    public function inventoryAdjustments(): HasMany
    {
        return $this->hasMany(InventoryAdjustment::class);
    }

    public function inventoryRequestItems(): HasMany
    {
        return $this->hasMany(InventoryRequestItem::class);
    }

    /**
     * Items with a minimum set whose stock across all warehouses is below it.
     *
     * @param  Builder<Item>  $query
     */
    public function scopeBelowMinimum(Builder $query): void
    {
        $query->where('items.minimal_quantity', '>', 0)
            ->whereRaw(self::STOCK_TOTAL_SQL.' < items.minimal_quantity');
    }

    /**
     * Items with no stock in any warehouse.
     *
     * @param  Builder<Item>  $query
     */
    public function scopeOutOfStock(Builder $query): void
    {
        $query->whereRaw(self::STOCK_TOTAL_SQL.' = 0');
    }

    /**
     * Whether this item's stock reference blocks deleting it: stock rows,
     * procurement, request, transaction, opname or adjustment lines.
     */
    public function isInUse(): bool
    {
        return $this->inventories()->exists()
            || $this->inventoryProcurementItems()->exists()
            || $this->inventoryRequestItems()->exists()
            || $this->inventoryTransactions()->exists()
            || $this->stockOpnameItems()->exists()
            || $this->inventoryAdjustments()->exists();
    }

    public function itemCategory(): BelongsTo
    {
        return $this->belongsTo(ItemCategory::class);
    }
}

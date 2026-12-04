export interface ItemCategory {
    id: number | string;
    name: string;
    description?: string | null;
    created_at?: string;
    updated_at?: string;
}

export interface ItemVariant {
    id: string;
    item_id: string;
    name: string;
    created_at?: string;
    updated_at?: string;
}

export interface Item {
    id: string;
    item_category_id: number | string;
    name: string;
    code: string;
    unit: string;
    minimal_quantity: number;
    description?: string | null;
    picture?: string | null;
    picture_url?: string | null;
    created_at?: string;
    updated_at?: string;
    item_category?: ItemCategory;
    variants?: ItemVariant[];
}

export interface Warehouse {
    id: string;
    name: string;
    code?: string | null;
    organization_id?: string | null;
    description?: string | null;
    is_active?: boolean;
}

/** A warehouse in the warehouse list, with what it holds. */
export interface WarehouseListEntry {
    id: string;
    name: string;
    code: string;
    organization_id: string;
    description?: string | null;
    is_active: boolean;
    organization?: { id: string; name: string } | null;
    /** Distinct items stocked here. */
    inventories_count: number;
    /** Units of every item stocked here; null when there is no stock. */
    inventories_sum_quantity: number | string | null;
}

/** An item's stock in the warehouse shown on the warehouse page. */
export interface WarehouseStockLine {
    id: string;
    item_id: string;
    quantity: number;
    updated_at: string;
    item?: {
        id: string;
        name: string;
        code: string;
        unit: string;
        minimal_quantity: number;
    } | null;
}

/** A stock movement in the warehouse shown on the warehouse page. */
export interface WarehouseTransaction {
    id: string;
    item_id: string;
    type: 'in' | 'out' | 'adjustment';
    quantity: number;
    balance_after: number;
    transaction_date: string;
    reference?: string | null;
    notes?: string | null;
    item?: { id: string; name: string; code: string; unit: string } | null;
}

/** An item's stock in one warehouse. */
export interface Inventory {
    id: string;
    warehouse_id: string;
    item_id: string;
    quantity: number;
    /** The item's stock summed across every warehouse (stock overview). */
    item_total?: number;
    item?: Item;
    warehouse?: Pick<Warehouse, 'id' | 'name' | 'code'>;
}

/** An item row in the item list, with its stock across all warehouses. */
export interface ItemListEntry extends Item {
    stock_total: number;
    variants_count: number;
}

/** A procurement line for an item, as shown on the item's page. */
export interface ItemProcurementLine {
    id: string;
    inventory_procurement_id: string;
    quantity: number;
    created_at: string;
    inventory_procurement?: {
        id: string;
        request_number: string;
        title: string;
        status: string;
        created_at: string;
    } | null;
}

/** A request line for an item, as shown on the item's page. */
export interface ItemRequestLine {
    id: string;
    inventory_request_id: string;
    quantity: number;
    created_at: string;
    inventory_request?: {
        id: string;
        request_number: string;
        employee_id: string;
        request_date: string;
        status: string;
        employee?: { id: string; name: string } | null;
    } | null;
}

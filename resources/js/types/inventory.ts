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

CREATE TABLE inventory_movements (
    id UUID PRIMARY KEY,
    product_id UUID NOT NULL,
    warehouse_id UUID NOT NULL,
    movement_type VARCHAR(40) NOT NULL,
    quantity_before INTEGER NOT NULL,
    quantity_after INTEGER NOT NULL,
    quantity_delta INTEGER NOT NULL,
    reason VARCHAR(500),
    performed_by VARCHAR(255) NOT NULL,
    reference_type VARCHAR(50),
    reference_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_movement_product
        FOREIGN KEY (product_id) REFERENCES products(id),

    CONSTRAINT fk_movement_warehouse
        FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),

    CONSTRAINT chk_movement_quantities
        CHECK (quantity_before >= 0 AND quantity_after >= 0),

    CONSTRAINT chk_movement_delta
        CHECK (quantity_delta = quantity_after - quantity_before)
);

CREATE INDEX idx_inventory_movements_product
    ON inventory_movements(product_id, created_at DESC);

CREATE INDEX idx_inventory_movements_warehouse
    ON inventory_movements(warehouse_id, created_at DESC);

CREATE INDEX idx_inventory_movements_created
    ON inventory_movements(created_at DESC);
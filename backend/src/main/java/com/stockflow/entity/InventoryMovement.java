package com.stockflow.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "inventory_movements")
public class InventoryMovement {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "warehouse_id", nullable = false)
    private Warehouse warehouse;

    @Column(name = "movement_type", nullable = false, length = 40)
    private String movementType;

    @Column(name = "quantity_before", nullable = false)
    private Integer quantityBefore;

    @Column(name = "quantity_after", nullable = false)
    private Integer quantityAfter;

    @Column(name = "quantity_delta", nullable = false)
    private Integer quantityDelta;

    @Column(length = 500)
    private String reason;

    @Column(name = "performed_by", nullable = false, length = 255)
    private String performedBy;

    @Column(name = "reference_type", length = 50)
    private String referenceType;

    @Column(name = "reference_id")
    private UUID referenceId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected InventoryMovement() {}

    public InventoryMovement(
            Product product,
            Warehouse warehouse,
            String movementType,
            int quantityBefore,
            int quantityAfter,
            String reason,
            String performedBy,
            String referenceType,
            UUID referenceId) {
        this.product = product;
        this.warehouse = warehouse;
        this.movementType = movementType;
        this.quantityBefore = quantityBefore;
        this.quantityAfter = quantityAfter;
        this.quantityDelta = quantityAfter - quantityBefore;
        this.reason = reason;
        this.performedBy = performedBy;
        this.referenceType = referenceType;
        this.referenceId = referenceId;
    }

    @PrePersist
    protected void onCreate() {
        createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public Product getProduct() { return product; }
    public Warehouse getWarehouse() { return warehouse; }
    public String getMovementType() { return movementType; }
    public Integer getQuantityBefore() { return quantityBefore; }
    public Integer getQuantityAfter() { return quantityAfter; }
    public Integer getQuantityDelta() { return quantityDelta; }
    public String getReason() { return reason; }
    public String getPerformedBy() { return performedBy; }
    public String getReferenceType() { return referenceType; }
    public UUID getReferenceId() { return referenceId; }
    public Instant getCreatedAt() { return createdAt; }
}
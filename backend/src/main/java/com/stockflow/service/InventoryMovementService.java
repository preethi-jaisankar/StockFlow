package com.stockflow.service;

import com.stockflow.entity.*;
import com.stockflow.repository.InventoryMovementRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class InventoryMovementService {

    private final InventoryMovementRepository repository;

    public InventoryMovementService(InventoryMovementRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public InventoryMovement record(
            Product product,
            Warehouse warehouse,
            String movementType,
            int before,
            int after,
            String reason,
            String performedBy,
            String referenceType,
            UUID referenceId) {

        if (product == null || warehouse == null) {
            throw new IllegalArgumentException("Product and warehouse are required");
        }

        if (before < 0 || after < 0) {
            throw new IllegalArgumentException("Inventory quantities cannot be negative");
        }

        if (performedBy == null || performedBy.isBlank()) {
            performedBy = "SYSTEM";
        }

        return repository.save(new InventoryMovement(
                product, warehouse, movementType, before, after,
                reason, performedBy, referenceType, referenceId));
    }

    public Page<InventoryMovement> all(Pageable pageable) {
        return repository.findAll(pageable);
    }

    public Page<InventoryMovement> byProduct(UUID productId, Pageable pageable) {
        return repository.findByProductId(productId, pageable);
    }

    public Page<InventoryMovement> byWarehouse(UUID warehouseId, Pageable pageable) {
        return repository.findByWarehouseId(warehouseId, pageable);
    }

    public Page<InventoryMovement> byProductAndWarehouse(
            UUID productId, UUID warehouseId, Pageable pageable) {
        return repository.findByProductIdAndWarehouseId(
                productId, warehouseId, pageable);
    }
}
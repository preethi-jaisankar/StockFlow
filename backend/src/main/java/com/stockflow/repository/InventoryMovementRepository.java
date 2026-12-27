package com.stockflow.repository;

import com.stockflow.entity.InventoryMovement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface InventoryMovementRepository
        extends JpaRepository<InventoryMovement, UUID> {

    Page<InventoryMovement> findByProductId(UUID productId, Pageable pageable);

    Page<InventoryMovement> findByWarehouseId(UUID warehouseId, Pageable pageable);

    Page<InventoryMovement> findByProductIdAndWarehouseId(
            UUID productId, UUID warehouseId, Pageable pageable);
}
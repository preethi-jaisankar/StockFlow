package com.stockflow.controller;

import com.stockflow.entity.InventoryMovement;
import com.stockflow.security.RolePermissions;
import com.stockflow.service.InventoryMovementService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/inventory")
public class InventoryMovementController {

    private static final int MAX_PAGE_SIZE = 100;
    private final InventoryMovementService movementService;

    public InventoryMovementController(InventoryMovementService movementService) {
        this.movementService = movementService;
    }

    @Transactional(readOnly = true)
    @GetMapping("/movements")
    @PreAuthorize(RolePermissions.VIEWER)
    public Page<MovementResponse> getMovements(
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        if (page < 0) {
            throw new IllegalArgumentException("Page must not be negative");
        }
        if (size < 1) {
            throw new IllegalArgumentException("Page size must be positive");
        }

        Pageable pageable = PageRequest.of(
                page,
                Math.min(size, MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "createdAt")
        );

        Page<InventoryMovement> movements;

        if (productId != null && warehouseId != null) {
            movements = movementService.byProductAndWarehouse(
                    productId, warehouseId, pageable);
        } else if (productId != null) {
            movements = movementService.byProduct(productId, pageable);
        } else if (warehouseId != null) {
            movements = movementService.byWarehouse(warehouseId, pageable);
        } else {
            movements = movementService.all(pageable);
        }

        return movements.map(MovementResponse::from);
    }

    public record MovementResponse(
            UUID id,
            UUID productId,
            String productName,
            UUID warehouseId,
            String warehouseName,
            String movementType,
            Integer quantityBefore,
            Integer quantityAfter,
            Integer quantityDelta,
            String reason,
            String performedBy,
            String referenceType,
            UUID referenceId,
            Instant createdAt) {

        static MovementResponse from(InventoryMovement movement) {
            return new MovementResponse(
                    movement.getId(),
                    movement.getProduct().getId(),
                    movement.getProduct().getName(),
                    movement.getWarehouse().getId(),
                    movement.getWarehouse().getName(),
                    movement.getMovementType(),
                    movement.getQuantityBefore(),
                    movement.getQuantityAfter(),
                    movement.getQuantityDelta(),
                    movement.getReason(),
                    movement.getPerformedBy(),
                    movement.getReferenceType(),
                    movement.getReferenceId(),
                    movement.getCreatedAt()
            );
        }
    }
}
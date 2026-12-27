package com.stockflow.controller;

import com.stockflow.entity.Inventory;
import com.stockflow.service.InventoryService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/inventory")
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    public record InventoryResponse(
            UUID id,
            UUID productId,
            String productName,
            UUID warehouseId,
            String warehouseName,
            Integer quantity,
            Instant updatedAt
    ) {
        public static InventoryResponse from(Inventory item) {
            return new InventoryResponse(
                    item.getId(),
                    item.getProduct().getId(),
                    item.getProduct().getName(),
                    item.getWarehouse().getId(),
                    item.getWarehouse().getName(),
                    item.getQuantity(),
                    item.getUpdatedAt()
            );
        }
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<InventoryResponse> getAllInventory() {
        return inventoryService.getAllInventory()
                .stream()
                .map(InventoryResponse::from)
                .toList();
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public InventoryResponse getInventoryById(@PathVariable UUID id) {
        return InventoryResponse.from(
                inventoryService.getInventoryById(id)
        );
    }

    @GetMapping("/warehouse/{warehouseId}")
    @Transactional(readOnly = true)
    public List<InventoryResponse> getByWarehouse(
            @PathVariable UUID warehouseId
    ) {
        return inventoryService.getInventoryByWarehouse(warehouseId)
                .stream()
                .map(InventoryResponse::from)
                .toList();
    }

    @GetMapping("/product/{productId}")
    @Transactional(readOnly = true)
    public List<InventoryResponse> getByProduct(
            @PathVariable UUID productId
    ) {
        return inventoryService.getInventoryByProduct(productId)
                .stream()
                .map(InventoryResponse::from)
                .toList();
    }
}
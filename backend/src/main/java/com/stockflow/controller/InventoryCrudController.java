
package com.stockflow.controller;

import com.stockflow.entity.Category;
import com.stockflow.entity.Product;
import com.stockflow.entity.Warehouse;
import com.stockflow.security.RolePermissions;
import com.stockflow.service.InventoryCrudService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class InventoryCrudController {

    private final InventoryCrudService service;

    public InventoryCrudController(InventoryCrudService service) {
        this.service = service;
    }

    public record CategoryRequest(String name, String description) {}

    public record WarehouseCreateRequest(
            String name,
            String code,
            String address
    ) {}

    public record WarehouseRequest(
            String name,
            String code,
            String address,
            boolean active
    ) {}

    public record ProductRequest(
            String sku,
            String name,
            String description,
            UUID categoryId,
            BigDecimal unitPrice,
            Integer reorderLevel,
            boolean active
    ) {}

    public record ProductWithInventoryRequest(
            String sku,
            String name,
            String description,
            UUID categoryId,
            BigDecimal unitPrice,
            Integer reorderLevel,
            UUID warehouseId,
            Integer initialQuantity
    ) {}
    public record InventoryRequest(
            UUID productId,
            UUID warehouseId,
            Integer quantity
    ) {}

    public record QuantityRequest(Integer quantity) {}

    public record ProductResponse(
            UUID id,
            String sku,
            String name,
            String description,
            UUID categoryId,
            String categoryName,
            BigDecimal unitPrice,
            Integer reorderLevel,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ProductResponse from(Product product) {
            return new ProductResponse(
                    product.getId(),
                    product.getSku(),
                    product.getName(),
                    product.getDescription(),
                    product.getCategory() != null
                            ? product.getCategory().getId() : null,
                    product.getCategory() != null
                            ? product.getCategory().getName() : null,
                    product.getUnitPrice(),
                    product.getReorderLevel(),
                    product.isActive(),
                    product.getCreatedAt(),
                    product.getUpdatedAt()
            );
        }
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
        public static InventoryResponse from(
                com.stockflow.entity.Inventory item
        ) {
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

        public record InventoryAdjustmentRequest(
            UUID productId,
            UUID warehouseId,
            Integer delta
    ) {}

    public record InventoryTransferRequest(
            UUID productId,
            UUID sourceWarehouseId,
            UUID targetWarehouseId,
            Integer quantity
    ) {}

    @PostMapping("/inventory/adjustments")
    @PreAuthorize(RolePermissions.STAFF)
    @Transactional
    public InventoryResponse adjustInventory(
            @RequestBody InventoryAdjustmentRequest request
    ) {
        return InventoryResponse.from(service.adjustInventory(
                request.productId(), request.warehouseId(), request.delta()
        ));
    }

    @PostMapping("/inventory/transfers")
    @PreAuthorize(RolePermissions.STAFF)
    public java.util.Map<String, String> transferInventory(
            @RequestBody InventoryTransferRequest request
    ) {
        service.transferInventory(
                request.productId(),
                request.sourceWarehouseId(),
                request.targetWarehouseId(),
                request.quantity()
        );
        return java.util.Map.of("status", "TRANSFER_COMPLETED");
    }
// CATEGORY CRUD

    @PostMapping("/categories")
    @PreAuthorize(RolePermissions.MANAGER)
    public Category createCategory(@RequestBody CategoryRequest r) {
        return service.createCategory(r.name(), r.description());
    }

    @PutMapping("/categories/{id}")
    @PreAuthorize(RolePermissions.MANAGER)
    public Category updateCategory(
            @PathVariable UUID id,
            @RequestBody CategoryRequest r
    ) {
        return service.updateCategory(id, r.name(), r.description());
    }

    @DeleteMapping("/categories/{id}")
    @PreAuthorize(RolePermissions.MANAGER)
    public void deleteCategory(@PathVariable UUID id) {
        service.deleteCategory(id);
    }

    // WAREHOUSE CRUD

    @PostMapping("/warehouses")
    @PreAuthorize(RolePermissions.MANAGER)
    public Warehouse createWarehouse(@RequestBody WarehouseCreateRequest r) {
        return service.createWarehouse(r.name(), r.code(), r.address());
    }

    @PutMapping("/warehouses/{id}")
    @PreAuthorize(RolePermissions.MANAGER)
    public Warehouse updateWarehouse(
            @PathVariable UUID id,
            @RequestBody WarehouseRequest r
    ) {
        return service.updateWarehouse(
                id, r.name(), r.code(), r.address(), r.active()
        );
    }

    @DeleteMapping("/warehouses/{id}")
    @PreAuthorize(RolePermissions.MANAGER)
    public void deleteWarehouse(@PathVariable UUID id) {
        service.deleteWarehouse(id);
    }

    // PRODUCT CRUD

    @PostMapping("/products")
    @PreAuthorize(RolePermissions.MANAGER)
    @Transactional
    public ProductResponse createProduct(@RequestBody ProductRequest r) {
        return ProductResponse.from(
                service.createProduct(
                        r.sku(), r.name(), r.description(),
                        r.categoryId(), r.unitPrice(), r.reorderLevel()
                )
        );
    }

    @PostMapping("/products/with-inventory")
    @PreAuthorize(RolePermissions.MANAGER)
    @Transactional
    public ProductResponse createProductWithInventory(
            @RequestBody ProductWithInventoryRequest r) {
        return ProductResponse.from(
                service.createProductWithInventory(
                        r.sku(), r.name(), r.description(),
                        r.categoryId(), r.unitPrice(), r.reorderLevel(),
                        r.warehouseId(), r.initialQuantity()
                )
        );
    }
    @PutMapping("/products/{id}")
    @PreAuthorize(RolePermissions.MANAGER)
    @Transactional
    public ProductResponse updateProduct(
            @PathVariable UUID id,
            @RequestBody ProductRequest r
    ) {
        return ProductResponse.from(
                service.updateProduct(
                        id, r.sku(), r.name(), r.description(),
                        r.categoryId(), r.unitPrice(), r.reorderLevel(),
                        r.active()
                )
        );
    }

    @DeleteMapping("/products/{id}")
    @PreAuthorize(RolePermissions.MANAGER)
    public void deleteProduct(@PathVariable UUID id) {
        service.deleteProduct(id);
    }

    // INVENTORY CRUD

    @PostMapping("/inventory")
    @PreAuthorize(RolePermissions.STAFF)
    @Transactional
    public InventoryResponse createInventory(@RequestBody InventoryRequest r) {
        return InventoryResponse.from(
                service.createInventory(
                        r.productId(), r.warehouseId(), r.quantity()
                )
        );
    }

    @PutMapping("/inventory/{id}")
    @PreAuthorize(RolePermissions.STAFF)
    @Transactional
    public InventoryResponse updateInventory(
            @PathVariable UUID id,
            @RequestBody QuantityRequest r
    ) {
        return InventoryResponse.from(
                service.updateInventory(id, r.quantity())
        );
    }

    @DeleteMapping("/inventory/{id}")
    @PreAuthorize(RolePermissions.STAFF)
    public void deleteInventory(@PathVariable UUID id) {
        service.deleteInventory(id);
    }
}

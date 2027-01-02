package com.stockflow.service;

import com.stockflow.entity.*;
import com.stockflow.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class InventoryCrudService {
    @org.springframework.beans.factory.annotation.Autowired
    private InventoryMovementService movementService;


    private final CategoryRepository categories;
    private final WarehouseRepository warehouses;
    private final ProductRepository products;
    private final InventoryRepository inventory;

    public InventoryCrudService(CategoryRepository categories,
            WarehouseRepository warehouses,
            ProductRepository products,
            InventoryRepository inventory) {
        this.categories = categories;
        this.warehouses = warehouses;
        this.products = products;
        this.inventory = inventory;
    }

    public Category createCategory(String name, String description) {
        if (name == null || name.isBlank()) throw new IllegalArgumentException("Category name is required");
        if (categories.existsByNameIgnoreCase(name)) throw new IllegalArgumentException("Category already exists");
        Category c = new Category();
        c.setName(name.trim());
        c.setDescription(description);
        return categories.save(c);
    }

    public Category updateCategory(UUID id, String name, String description) {
        Category c = categories.findById(id).orElseThrow(() -> new IllegalArgumentException("Category not found"));
        if (name == null || name.isBlank()) throw new IllegalArgumentException("Category name is required");
        c.setName(name.trim());
        c.setDescription(description);
        return categories.save(c);
    }

    public void deleteCategory(UUID id) {
        if (!categories.existsById(id)) throw new IllegalArgumentException("Category not found");
        categories.deleteById(id);
    }

    public Warehouse createWarehouse(String name, String code, String address) {
        if (name == null || name.isBlank() || code == null || code.isBlank())
            throw new IllegalArgumentException("Warehouse name and code are required");
        if (warehouses.existsByCode(code)) throw new IllegalArgumentException("Warehouse code already exists");
        Warehouse w = new Warehouse();
        w.setName(name.trim());
        w.setCode(code.trim());
        w.setAddress(address);
        return warehouses.save(w);
    }

    public Warehouse updateWarehouse(UUID id, String name, String code, String address, boolean active) {
        Warehouse w = warehouses.findById(id).orElseThrow(() -> new IllegalArgumentException("Warehouse not found"));
        if (name == null || name.isBlank() || code == null || code.isBlank())
            throw new IllegalArgumentException("Warehouse name and code are required");
        if (!w.getCode().equalsIgnoreCase(code) && warehouses.existsByCode(code))
            throw new IllegalArgumentException("Warehouse code already exists");
        w.setName(name.trim());
        w.setCode(code.trim());
        w.setAddress(address);
        w.setActive(active);
        return warehouses.save(w);
    }

    public void deleteWarehouse(UUID id) {
        if (!warehouses.existsById(id)) throw new IllegalArgumentException("Warehouse not found");
        warehouses.deleteById(id);
    }

    public Product createProduct(String sku, String name, String description,
            UUID categoryId, BigDecimal unitPrice, Integer reorderLevel) {
        if (sku == null || sku.isBlank() || name == null || name.isBlank())
            throw new IllegalArgumentException("Product SKU and name are required");
        if (products.existsBySkuIgnoreCase(sku)) throw new IllegalArgumentException("Product SKU already exists");
        Product p = new Product();
        p.setSku(sku.trim());
        p.setName(name.trim());
        p.setDescription(description);
        p.setCategory(categoryId == null ? null :
            categories.findById(categoryId).orElseThrow(() -> new IllegalArgumentException("Category not found")));
        p.setUnitPrice(unitPrice == null ? BigDecimal.ZERO : unitPrice);
        p.setReorderLevel(reorderLevel == null ? 0 : reorderLevel);
        validateProduct(p);
        return products.save(p);
    }

    public Product createProductWithInventory(
            String sku, String name, String description,
            UUID categoryId, BigDecimal unitPrice, Integer reorderLevel,
            UUID warehouseId, Integer initialQuantity) {

        if (warehouseId == null)
            throw new IllegalArgumentException("Please select a warehouse");
        if (initialQuantity == null || initialQuantity < 0)
            throw new IllegalArgumentException("Opening stock cannot be negative");

        Warehouse warehouse = warehouses.findById(warehouseId)
                .orElseThrow(() -> new IllegalArgumentException("Warehouse not found"));

        if (!warehouse.isActive())
            throw new IllegalArgumentException("Please select an active warehouse");

        Product product = createProduct(
                sku, name, description, categoryId, unitPrice, reorderLevel
        );

        createInventory(product.getId(), warehouseId, initialQuantity);
        return product;
    }
    public Product updateProduct(UUID id, String sku, String name, String description,
            UUID categoryId, BigDecimal unitPrice, Integer reorderLevel, boolean active) {
        Product p = products.findById(id).orElseThrow(() -> new IllegalArgumentException("Product not found"));
        if (sku == null || sku.isBlank() || name == null || name.isBlank())
            throw new IllegalArgumentException("Product SKU and name are required");
        if (!p.getSku().equalsIgnoreCase(sku) && products.existsBySkuIgnoreCase(sku))
            throw new IllegalArgumentException("Product SKU already exists");
        p.setSku(sku.trim());
        p.setName(name.trim());
        p.setDescription(description);
        p.setCategory(categoryId == null ? null :
            categories.findById(categoryId).orElseThrow(() -> new IllegalArgumentException("Category not found")));
        p.setUnitPrice(unitPrice);
        p.setReorderLevel(reorderLevel);
        p.setActive(active);
        validateProduct(p);
        return products.save(p);
    }

    private void validateProduct(Product p) {
        if (p.getUnitPrice() == null || p.getUnitPrice().compareTo(BigDecimal.ZERO) < 0)
            throw new IllegalArgumentException("Unit price cannot be negative");
        if (p.getReorderLevel() == null || p.getReorderLevel() < 0)
            throw new IllegalArgumentException("Reorder level cannot be negative");
    }

    public void deleteProduct(UUID id) {
        if (!products.existsById(id)) throw new IllegalArgumentException("Product not found");
        products.deleteById(id);
    }

    public Inventory createInventory(UUID productId, UUID warehouseId, Integer quantity) {
        Product p = products.findById(productId).orElseThrow(() -> new IllegalArgumentException("Product not found"));
        Warehouse w = warehouses.findById(warehouseId).orElseThrow(() -> new IllegalArgumentException("Warehouse not found"));
        if (quantity == null || quantity < 0) throw new IllegalArgumentException("Quantity cannot be negative");
        if (inventory.findByProductIdAndWarehouseId(productId, warehouseId).isPresent())
            throw new IllegalArgumentException("Inventory record already exists for this product and warehouse");
        Inventory item = new Inventory();
        item.setProduct(p);
        item.setWarehouse(w);
        item.setQuantity(quantity);
        Inventory saved = inventory.save(item);
        if (quantity > 0) {
            movementService.record(p, w, "INITIAL_STOCK", 0, quantity,
                    "Initial inventory creation", currentAuditActor(), "INVENTORY", saved.getId());
        }
        return saved;
    }

    public Inventory updateInventory(UUID id, Integer quantity) {
        if (quantity == null || quantity < 0) {
            throw new IllegalArgumentException("Quantity cannot be negative or null");
        }

        Inventory inventoryRecord = this.inventory.findByIdForUpdate(id)
                .orElseThrow(() -> new IllegalArgumentException("Inventory not found"));

        int before = inventoryRecord.getQuantity();
        inventoryRecord.setQuantity(quantity);
        Inventory saved = this.inventory.save(inventoryRecord);
        if (before != quantity) {
            movementService.record(saved.getProduct(), saved.getWarehouse(),
                    "ADJUSTMENT", before, quantity, "Manual inventory update",
                    currentAuditActor(), "INVENTORY", saved.getId());
        }
        return saved;
    }

    public void deleteInventory(UUID id) {
        if (!inventory.existsById(id)) throw new IllegalArgumentException("Inventory record not found");
        inventory.deleteById(id);
    }

    @org.springframework.transaction.annotation.Transactional
    public Inventory adjustInventory(UUID productId, UUID warehouseId, Integer delta) {
        if (productId == null || warehouseId == null || delta == null || delta == 0) {
            throw new IllegalArgumentException("Product, warehouse and non-zero adjustment are required");
        }

        Inventory inventoryRecord = this.inventory
                .findByProductAndWarehouseForUpdate(productId, warehouseId)
                .orElseThrow(() -> new IllegalArgumentException("Inventory not found"));

        int updated;
        try {
            updated = Math.addExact(inventoryRecord.getQuantity(), delta);
        } catch (ArithmeticException exception) {
            throw new IllegalArgumentException("Inventory quantity exceeds supported limits");
        }

        if (updated < 0) {
            throw new IllegalArgumentException("Insufficient stock");
        }

        int before = inventoryRecord.getQuantity();
        inventoryRecord.setQuantity(updated);
        Inventory saved = this.inventory.save(inventoryRecord);
        movementService.record(saved.getProduct(), saved.getWarehouse(),
                "ADJUSTMENT", before, updated, "Inventory quantity adjustment",
                currentAuditActor(), "INVENTORY", saved.getId());
        return saved;
    }

    public void transferInventory(
            UUID productId,
            UUID sourceWarehouseId,
            UUID targetWarehouseId,
            Integer quantity
    ) {
        if (productId == null || sourceWarehouseId == null || targetWarehouseId == null) {
            throw new IllegalArgumentException("Product and both warehouses are required");
        }
        if (sourceWarehouseId.equals(targetWarehouseId)) {
            throw new IllegalArgumentException("Source and target warehouses must differ");
        }
        if (quantity == null || quantity <= 0) {
            throw new IllegalArgumentException("Transfer quantity must be positive");
        }

        UUID firstWarehouse = sourceWarehouseId.compareTo(targetWarehouseId) < 0
                ? sourceWarehouseId : targetWarehouseId;
        UUID secondWarehouse = sourceWarehouseId.compareTo(targetWarehouseId) < 0
                ? targetWarehouseId : sourceWarehouseId;

        Inventory first = inventory
                .findByProductAndWarehouseForUpdate(productId, firstWarehouse)
                .orElseThrow(() -> new IllegalArgumentException("Inventory record not found"));
        Inventory second = inventory
                .findByProductAndWarehouseForUpdate(productId, secondWarehouse)
                .orElseThrow(() -> new IllegalArgumentException("Inventory record not found"));

        Inventory source = sourceWarehouseId.equals(firstWarehouse) ? first : second;
        Inventory target = targetWarehouseId.equals(firstWarehouse) ? first : second;

        if (source.getQuantity() < quantity) {
            throw new IllegalArgumentException("Insufficient stock for transfer");
        }

        int targetQuantity;
        try {
            targetQuantity = Math.addExact(target.getQuantity(), quantity);
        } catch (ArithmeticException exception) {
            throw new IllegalArgumentException("Target inventory quantity exceeds supported limits");
        }

        int sourceBefore = source.getQuantity();
        int targetBefore = target.getQuantity();
        int sourceAfter = sourceBefore - quantity;

        source.setQuantity(sourceAfter);
        target.setQuantity(targetQuantity);

        inventory.save(source);
        inventory.save(target);

        movementService.record(source.getProduct(), source.getWarehouse(),
                "TRANSFER_OUT", sourceBefore, sourceAfter,
                "Transfer to warehouse " + target.getWarehouse().getCode(),
                currentAuditActor(), "TRANSFER", null);

        movementService.record(target.getProduct(), target.getWarehouse(),
                "TRANSFER_IN", targetBefore, targetQuantity,
                "Transfer from warehouse " + source.getWarehouse().getCode(),
                currentAuditActor(), "TRANSFER", null);
    }
    private String currentAuditActor() {
        var authentication =
                org.springframework.security.core.context.SecurityContextHolder
                        .getContext().getAuthentication();

        return authentication == null || !authentication.isAuthenticated()
                ? "SYSTEM" : authentication.getName();
    }}

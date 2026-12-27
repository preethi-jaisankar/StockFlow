package com.stockflow;

import com.stockflow.entity.*;
import com.stockflow.service.InventoryCrudService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(classes = StockflowApplication.class)
@Import(TestcontainersConfiguration.class)
@TestPropertySource(properties = {
    "JWT_SECRET=U3RvY2tGbG93VGVzdFNlY3JldEtleUZvckp1bml0VGVzdGluZzEyMzQ1Njc4OTA="
})
class InventoryConcurrencyIntegrationTests {

    @Autowired
    private InventoryCrudService inventoryService;

    @Autowired
    private com.stockflow.repository.InventoryMovementRepository movementRepository;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private PlatformTransactionManager transactionManager;

    private TransactionTemplate transactions() {
        return new TransactionTemplate(transactionManager);
    }

    private record Fixture(UUID productId, UUID sourceId, UUID targetId) {}

    private long movementCount(UUID productId, String movementType) {
        return movementRepository.findByProductId(
                productId,
                org.springframework.data.domain.PageRequest.of(0, 100)
        ).getContent().stream()
                .filter(movement -> movement.getMovementType().equals(movementType))
                .count();
    }
    private Fixture seed(int sourceQuantity, int targetQuantity) {
        return transactions().execute(status -> {
            String suffix = UUID.randomUUID().toString();

            Product product = new Product();
            product.setSku("INV-" + suffix);
            product.setName("Inventory Test Product");
            product.setDescription("Concurrency integration test");
            product.setUnitPrice(new BigDecimal("100.00"));
            product.setReorderLevel(1);
            product.setActive(true);
            entityManager.persist(product);

            Warehouse source = warehouse("SRC-" + suffix);
            Warehouse target = warehouse("TGT-" + suffix);
            entityManager.persist(source);
            entityManager.persist(target);

            Inventory sourceInventory = new Inventory();
            sourceInventory.setProduct(product);
            sourceInventory.setWarehouse(source);
            sourceInventory.setQuantity(sourceQuantity);
            entityManager.persist(sourceInventory);

            Inventory targetInventory = new Inventory();
            targetInventory.setProduct(product);
            targetInventory.setWarehouse(target);
            targetInventory.setQuantity(targetQuantity);
            entityManager.persist(targetInventory);

            entityManager.flush();

            return new Fixture(product.getId(), source.getId(), target.getId());
        });
    }

    private Warehouse warehouse(String code) {
        Warehouse warehouse = new Warehouse();
        warehouse.setName("Test " + code);
        warehouse.setCode(code);
        warehouse.setAddress("Integration Test");
        warehouse.setActive(true);
        return warehouse;
    }

    private int quantity(UUID productId, UUID warehouseId) {
        return transactions().execute(status ->
            entityManager.createQuery(
                "SELECT i.quantity FROM Inventory i " +
                "WHERE i.product.id = :productId AND i.warehouse.id = :warehouseId",
                Integer.class
            )
            .setParameter("productId", productId)
            .setParameter("warehouseId", warehouseId)
            .getSingleResult()
        );
    }

    @Test
    void concurrentAdditionsMustNotLoseUpdates() throws Exception {
        Fixture fixture = seed(10, 0);
        int workers = 8;

        ExecutorService executor = Executors.newFixedThreadPool(workers);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<?>> tasks = new ArrayList<>();

        try {
            for (int i = 0; i < workers; i++) {
                tasks.add(executor.submit(() -> {
                    start.await();
                    inventoryService.adjustInventory(
                        fixture.productId(), fixture.sourceId(), 1
                    );
                    return null;
                }));
            }

            start.countDown();

            for (Future<?> task : tasks) {
                task.get();
            }
        } finally {
            executor.shutdownNow();
        }

        assertEquals(18, quantity(fixture.productId(), fixture.sourceId()));
    }
    @Test
    void successfulTransferMustCreateTwoAuditEntries() {
        Fixture fixture = seed(10, 2);

        inventoryService.transferInventory(
            fixture.productId(),
            fixture.sourceId(),
            fixture.targetId(),
            4
        );

        assertEquals(1, movementCount(fixture.productId(), "TRANSFER_OUT"));
        assertEquals(1, movementCount(fixture.productId(), "TRANSFER_IN"));
    }

    @Test
    void failedTransferMustNotCreateAuditEntries() {
        Fixture fixture = seed(5, Integer.MAX_VALUE);

        assertThrows(IllegalArgumentException.class, () ->
            inventoryService.transferInventory(
                fixture.productId(),
                fixture.sourceId(),
                fixture.targetId(),
                1
            )
        );

        assertEquals(0, movementCount(fixture.productId(), "TRANSFER_OUT"));
        assertEquals(0, movementCount(fixture.productId(), "TRANSFER_IN"));
    }


    @Test
    void insufficientStockMustNotCreateNegativeInventory() {
        Fixture fixture = seed(5, 0);

        assertThrows(IllegalArgumentException.class, () ->
            inventoryService.adjustInventory(
                fixture.productId(), fixture.sourceId(), -6
            )
        );

        assertEquals(5, quantity(fixture.productId(), fixture.sourceId()));
    }

    @Test
    void transferMustUpdateBothWarehouses() {
        Fixture fixture = seed(10, 2);

        inventoryService.transferInventory(
            fixture.productId(),
            fixture.sourceId(),
            fixture.targetId(),
            4
        );

        assertEquals(6, quantity(fixture.productId(), fixture.sourceId()));
        assertEquals(6, quantity(fixture.productId(), fixture.targetId()));
    }

    @Test
    void failedTransferMustLeaveBothWarehousesUnchanged() {
        Fixture fixture = seed(5, Integer.MAX_VALUE);

        assertThrows(IllegalArgumentException.class, () ->
            inventoryService.transferInventory(
                fixture.productId(),
                fixture.sourceId(),
                fixture.targetId(),
                1
            )
        );

        assertEquals(5, quantity(fixture.productId(), fixture.sourceId()));
        assertEquals(Integer.MAX_VALUE, quantity(fixture.productId(), fixture.targetId()));
    }

    @Test
    void concurrentDeductionsMustNeverOversell() throws Exception {
        Fixture fixture = seed(5, 0);
        int workers = 8;

        ExecutorService executor = Executors.newFixedThreadPool(workers);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Boolean>> tasks = new ArrayList<>();

        try {
            for (int i = 0; i < workers; i++) {
                tasks.add(executor.submit(() -> {
                    start.await();
                    try {
                        inventoryService.adjustInventory(
                            fixture.productId(), fixture.sourceId(), -1
                        );
                        return true;
                    } catch (IllegalArgumentException exception) {
                        return false;
                    }
                }));
            }

            start.countDown();

            int successfulDeductions = 0;
            for (Future<Boolean> task : tasks) {
                if (task.get()) {
                    successfulDeductions++;
                }
            }

            assertEquals(5, successfulDeductions);
            assertEquals(0, quantity(fixture.productId(), fixture.sourceId()));
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void opposingConcurrentTransfersMustCompleteWithoutDeadlock() throws Exception {
        Fixture fixture = seed(10, 10);
        int workers = 8;

        ExecutorService executor = Executors.newFixedThreadPool(workers);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<?>> tasks = new ArrayList<>();

        try {
            for (int i = 0; i < workers; i++) {
                final boolean forward = i % 2 == 0;

                tasks.add(executor.submit(() -> {
                    start.await();

                    inventoryService.transferInventory(
                        fixture.productId(),
                        forward ? fixture.sourceId() : fixture.targetId(),
                        forward ? fixture.targetId() : fixture.sourceId(),
                        1
                    );
                    return null;
                }));
            }

            start.countDown();

            for (Future<?> task : tasks) {
                task.get();
            }

            assertEquals(10, quantity(fixture.productId(), fixture.sourceId()));
            assertEquals(10, quantity(fixture.productId(), fixture.targetId()));
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void duplicateProductWarehouseInventoryMustBeRejected() {
        Fixture fixture = seed(5, 0);

        assertThrows(IllegalArgumentException.class, () ->
            inventoryService.createInventory(
                fixture.productId(), fixture.sourceId(), 1
            )
        );

        assertEquals(5, quantity(fixture.productId(), fixture.sourceId()));
    }}

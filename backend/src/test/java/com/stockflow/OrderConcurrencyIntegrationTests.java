package com.stockflow;

import com.stockflow.StockflowApplication;
import com.stockflow.service.OrderService;
import com.stockflow.TestcontainersConfiguration;
import com.stockflow.dto.CreateOrderRequest;
import com.stockflow.dto.OrderItemRequest;
import com.stockflow.entity.*;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(classes = StockflowApplication.class)
@Import(TestcontainersConfiguration.class)
@TestPropertySource(properties = {
    "JWT_SECRET=U3RvY2tGbG93VGVzdFNlY3JldEtleUZvckp1bml0VGVzdGluZzEyMzQ1Njc4OTA="
})
class OrderConcurrencyIntegrationTests {

    @Autowired
    private OrderService orderService;

    @Autowired
    private com.stockflow.repository.InventoryMovementRepository movementRepository;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private PlatformTransactionManager transactionManager;

    private TransactionTemplate transactions() {
        return new TransactionTemplate(transactionManager);
    }

    private record Fixture(
        UUID warehouseId,
        UUID productId,
        String email,
        String customerName
    ) {}

    private record TwoProductFixture(
        UUID warehouseId,
        UUID activeProductId,
        UUID inactiveProductId,
        String email,
        String customerName
    ) {}

    private Fixture seed(int quantity) {
        return transactions().execute(status -> {
            String suffix = UUID.randomUUID().toString();

            User user = new User();
            user.setFullName("Order Test User");
            user.setEmail("order-test-" + suffix + "@stockflow.test");
            user.setPasswordHash("integration-test-hash");
            user.setEnabled(true);
            entityManager.persist(user);

            Warehouse warehouse = new Warehouse();
            warehouse.setName("Test Warehouse " + suffix);
            warehouse.setCode("WH-" + suffix.substring(0, 12));
            warehouse.setAddress("Integration Test");
            warehouse.setActive(true);
            entityManager.persist(warehouse);

            Product product = new Product();
            product.setSku("SKU-" + suffix);
            product.setName("Test Product " + suffix);
            product.setDescription("Integration test product");
            product.setUnitPrice(new BigDecimal("100.00"));
            product.setReorderLevel(1);
            product.setActive(true);
            entityManager.persist(product);

            Inventory inventory = new Inventory();
            inventory.setProduct(product);
            inventory.setWarehouse(warehouse);
            inventory.setQuantity(quantity);
            entityManager.persist(inventory);

            entityManager.flush();

            return new Fixture(
                warehouse.getId(),
                product.getId(),
                user.getEmail(),
                "Customer-" + suffix
            );
        });
    }

    private TwoProductFixture seedRollbackScenario() {
        return transactions().execute(status -> {
            String suffix = UUID.randomUUID().toString();

            User user = new User();
            user.setFullName("Rollback Test User");
            user.setEmail("rollback-" + suffix + "@stockflow.test");
            user.setPasswordHash("integration-test-hash");
            user.setEnabled(true);
            entityManager.persist(user);

            Warehouse warehouse = new Warehouse();
            warehouse.setName("Rollback Warehouse " + suffix);
            warehouse.setCode("RB-" + suffix.substring(0, 12));
            warehouse.setAddress("Integration Test");
            warehouse.setActive(true);
            entityManager.persist(warehouse);

            Product first = new Product();
            first.setSku("RBA-" + suffix);
            first.setName("Rollback Product A");
            first.setUnitPrice(new BigDecimal("50.00"));
            first.setReorderLevel(1);
            first.setActive(true);
            entityManager.persist(first);

            Product second = new Product();
            second.setSku("RBB-" + suffix);
            second.setName("Rollback Product B");
            second.setUnitPrice(new BigDecimal("75.00"));
            second.setReorderLevel(1);
            second.setActive(true);
            entityManager.persist(second);

            entityManager.flush();

            Product activeProduct;
            Product inactiveProduct;

            if (first.getId().toString().compareTo(second.getId().toString()) < 0) {
                activeProduct = first;
                inactiveProduct = second;
            } else {
                activeProduct = second;
                inactiveProduct = first;
            }

            inactiveProduct.setActive(false);

            Inventory firstInventory = new Inventory();
            firstInventory.setProduct(activeProduct);
            firstInventory.setWarehouse(warehouse);
            firstInventory.setQuantity(10);
            entityManager.persist(firstInventory);

            Inventory secondInventory = new Inventory();
            secondInventory.setProduct(inactiveProduct);
            secondInventory.setWarehouse(warehouse);
            secondInventory.setQuantity(10);
            entityManager.persist(secondInventory);

            entityManager.flush();

            return new TwoProductFixture(
                warehouse.getId(),
                activeProduct.getId(),
                inactiveProduct.getId(),
                user.getEmail(),
                "Rollback Customer " + suffix
            );
        });
    }

    private CreateOrderRequest request(
        Fixture fixture,
        int quantity
    ) {
        return new CreateOrderRequest(
            fixture.customerName(),
            "customer@stockflow.test",
            fixture.warehouseId(),
            "Integration test order",
            List.of(new OrderItemRequest(fixture.productId(), quantity))
        );
    }

    private int readQuantity(UUID productId, UUID warehouseId) {
        return transactions().execute(status ->
            entityManager.createQuery(
                "SELECT i.quantity FROM Inventory i " +
                "WHERE i.product.id = :productId " +
                "AND i.warehouse.id = :warehouseId",
                Integer.class
            )
            .setParameter("productId", productId)
            .setParameter("warehouseId", warehouseId)
            .getSingleResult()
        );
    }

    private long orderCount(String customerName) {
        return transactions().execute(status ->
            entityManager.createQuery(
                "SELECT COUNT(o) FROM Order o WHERE o.customerName = :name",
                Long.class
            )
            .setParameter("name", customerName)
            .getSingleResult()
        );
    }

    private UUID findOrderId(String customerName) {
        return transactions().execute(status ->
            entityManager.createQuery(
                "SELECT o.id FROM Order o WHERE o.customerName = :name",
                UUID.class
            )
            .setParameter("name", customerName)
            .getSingleResult()
        );
    }

    @Test
    void concurrentOrdersMustNotOversellInventory() throws Exception {
        Fixture fixture = seed(5);

        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);

        try {
            Callable<Boolean> orderAttempt = () -> {
                ready.countDown();
                start.await(10, TimeUnit.SECONDS);

                try {
                    orderService.createOrder(request(fixture, 4), fixture.email());
                    return true;
                } catch (IllegalArgumentException expected) {
                    return false;
                }
            };

            Future<Boolean> first = executor.submit(orderAttempt);
            Future<Boolean> second = executor.submit(orderAttempt);

            assertTrue(ready.await(10, TimeUnit.SECONDS));
            start.countDown();

            boolean firstSucceeded = first.get(30, TimeUnit.SECONDS);
            boolean secondSucceeded = second.get(30, TimeUnit.SECONDS);

            assertEquals(
                1,
                (firstSucceeded ? 1 : 0) + (secondSucceeded ? 1 : 0),
                "Exactly one competing order should succeed"
            );

            assertEquals(1, readQuantity(fixture.productId(), fixture.warehouseId()));
            assertEquals(1, orderCount(fixture.customerName()));
        } finally {
            start.countDown();
            executor.shutdownNow();
        }
    }

    @Test
    void insufficientStockMustNotCreateOrderOrChangeInventory() {
        Fixture fixture = seed(2);

        assertThrows(
            IllegalArgumentException.class,
            () -> orderService.createOrder(request(fixture, 3), fixture.email())
        );

        assertEquals(2, readQuantity(fixture.productId(), fixture.warehouseId()));
        assertEquals(0, orderCount(fixture.customerName()));
    }

    @Test
    void failedOrderMustRollbackEarlierInventoryDeduction() {
        TwoProductFixture fixture = seedRollbackScenario();

        CreateOrderRequest request = new CreateOrderRequest(
            fixture.customerName(),
            "customer@stockflow.test",
            fixture.warehouseId(),
            "Rollback verification",
            List.of(
                new OrderItemRequest(fixture.activeProductId(), 3),
                new OrderItemRequest(fixture.inactiveProductId(), 2)
            )
        );

        assertThrows(
            IllegalArgumentException.class,
            () -> orderService.createOrder(request, fixture.email())
        );

        assertEquals(10, readQuantity(
            fixture.activeProductId(),
            fixture.warehouseId()
        ));

        assertEquals(10, readQuantity(
            fixture.inactiveProductId(),
            fixture.warehouseId()
        ));

        assertEquals(0, orderCount(fixture.customerName()));
    }

    @Test
    void cancellationMustRestoreStockExactlyOnce() {
        Fixture fixture = seed(10);

        orderService.createOrder(request(fixture, 4), fixture.email());

        assertEquals(6, readQuantity(fixture.productId(), fixture.warehouseId()));

        UUID orderId = findOrderId(fixture.customerName());

        var deductionEntries = movementRepository.findAll().stream()
            .filter(m -> orderId.equals(m.getReferenceId()))
            .filter(m -> "ORDER_DEDUCTION".equals(m.getMovementType()))
            .toList();

        assertEquals(1, deductionEntries.size());
        assertEquals(10, deductionEntries.get(0).getQuantityBefore());
        assertEquals(6, deductionEntries.get(0).getQuantityAfter());
        assertEquals(fixture.email(), deductionEntries.get(0).getPerformedBy());
        assertEquals("ORDER", deductionEntries.get(0).getReferenceType());

        orderService.updateOrderStatus(orderId, OrderStatus.CANCELLED);

        assertEquals(10, readQuantity(fixture.productId(), fixture.warehouseId()));

        var restorationEntries = movementRepository.findAll().stream()
            .filter(m -> orderId.equals(m.getReferenceId()))
            .filter(m -> "ORDER_RESTORATION".equals(m.getMovementType()))
            .toList();

        assertEquals(1, restorationEntries.size());
        assertEquals(6, restorationEntries.get(0).getQuantityBefore());
        assertEquals(10, restorationEntries.get(0).getQuantityAfter());
        assertEquals("ORDER", restorationEntries.get(0).getReferenceType());

        assertThrows(
            IllegalArgumentException.class,
            () -> orderService.updateOrderStatus(orderId, OrderStatus.CANCELLED)
        );

        assertEquals(10, readQuantity(fixture.productId(), fixture.warehouseId()));

        long restorationCount = movementRepository.findAll().stream()
            .filter(m -> orderId.equals(m.getReferenceId()))
            .filter(m -> "ORDER_RESTORATION".equals(m.getMovementType()))
            .count();

        assertEquals(1, restorationCount);
    }
}

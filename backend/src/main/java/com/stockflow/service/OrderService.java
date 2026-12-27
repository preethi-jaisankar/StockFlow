
package com.stockflow.service;

import com.stockflow.dto.CreateOrderRequest;
import com.stockflow.dto.OrderItemRequest;
import com.stockflow.dto.OrderResponse;
import com.stockflow.entity.*;
import com.stockflow.repository.*;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
public class OrderService {
    @org.springframework.beans.factory.annotation.Autowired
    private InventoryMovementService movementService;


    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final WarehouseRepository warehouseRepository;
    private final InventoryRepository inventoryRepository;
    private final UserRepository userRepository;

    public OrderService(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            WarehouseRepository warehouseRepository,
            InventoryRepository inventoryRepository,
            UserRepository userRepository) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.warehouseRepository = warehouseRepository;
        this.inventoryRepository = inventoryRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public OrderResponse createOrder(CreateOrderRequest request, String email) {

        if (request.customerName() == null || request.customerName().isBlank()) {
            throw new IllegalArgumentException("Customer name is required");
        }

        if (request.warehouseId() == null) {
            throw new IllegalArgumentException("Warehouse is required");
        }

        if (request.items() == null || request.items().isEmpty()) {
            throw new IllegalArgumentException("An order must contain at least one item");
        }

        Warehouse warehouse = warehouseRepository.findById(request.warehouseId())
                .orElseThrow(() -> new IllegalArgumentException("Warehouse not found"));

        if (!warehouse.isActive()) {
            throw new IllegalArgumentException("Warehouse is inactive");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Set<UUID> productIds = new HashSet<>();

        for (OrderItemRequest item : request.items()) {
            if (item.productId() == null || item.quantity() == null || item.quantity() <= 0) {
                throw new IllegalArgumentException(
                        "Each item needs a valid product and positive quantity");
            }

            if (!productIds.add(item.productId())) {
                throw new IllegalArgumentException(
                        "Duplicate products are not allowed in one order");
            }
        }

        List<OrderItemRequest> sortedItems = request.items().stream()
                .sorted(Comparator.comparing(item -> item.productId().toString()))
                .toList();

        Map<UUID, Inventory> lockedInventory = new HashMap<>();

        for (OrderItemRequest item : sortedItems) {
            Inventory inventory = inventoryRepository
                    .findByProductAndWarehouseForUpdate(
                            item.productId(), warehouse.getId())
                    .orElseThrow(() -> new IllegalArgumentException(
                            "Inventory record not found for product: " + item.productId()));

            if (inventory.getQuantity() < item.quantity()) {
                throw new IllegalArgumentException(
                        "Insufficient stock for product: " + item.productId());
            }

            lockedInventory.put(item.productId(), inventory);
        }

        Order order = new Order();
        order.setOrderNumber("ORD-" + UUID.randomUUID().toString()
                .substring(0, 8).toUpperCase());
        order.setCustomerName(request.customerName().trim());
        order.setCustomerEmail(request.customerEmail());
        order.setWarehouse(warehouse);
        order.setCreatedBy(user);
        order.setNotes(request.notes());

        BigDecimal total = BigDecimal.ZERO;
        Map<UUID, Integer> quantitiesBeforeOrder = new HashMap<>();

        for (OrderItemRequest itemRequest : request.items()) {

            Product product = productRepository.findById(itemRequest.productId())
                    .orElseThrow(() -> new IllegalArgumentException("Product not found"));

            if (!product.isActive()) {
                throw new IllegalArgumentException(
                        "Product is inactive: " + product.getName());
            }

            Inventory inventory = lockedInventory.get(itemRequest.productId());
            quantitiesBeforeOrder.put(itemRequest.productId(), inventory.getQuantity());
            inventory.setQuantity(inventory.getQuantity() - itemRequest.quantity());

            BigDecimal unitPrice = product.getUnitPrice();
            BigDecimal lineTotal = unitPrice.multiply(
                    BigDecimal.valueOf(itemRequest.quantity()));

            OrderItem orderItem = new OrderItem();
            orderItem.setProduct(product);
            orderItem.setQuantity(itemRequest.quantity());
            orderItem.setUnitPrice(unitPrice);
            orderItem.setLineTotal(lineTotal);

            order.addItem(orderItem);
            total = total.add(lineTotal);
        }

        order.setTotalAmount(total);

        Order savedOrder = orderRepository.save(order);

        for (OrderItem orderItem : savedOrder.getItems()) {
            Inventory changedInventory = lockedInventory.get(orderItem.getProduct().getId());
            int before = quantitiesBeforeOrder.get(orderItem.getProduct().getId());
            int after = changedInventory.getQuantity();

            movementService.record(orderItem.getProduct(), savedOrder.getWarehouse(),
                    "ORDER_DEDUCTION", before, after,
                    "Stock deducted for order " + savedOrder.getOrderNumber(),
                    email, "ORDER", savedOrder.getId());
        }

        return OrderResponse.from(savedOrder);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrders() {
        return orderRepository.findAll()
                .stream()
                .map(OrderResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(UUID id) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Order not found"));

        return OrderResponse.from(order);
    }

    @Transactional
    public OrderResponse updateOrderStatus(UUID id, OrderStatus newStatus) {

        if (newStatus == null) {
            throw new IllegalArgumentException("Order status is required");
        }

        Order order = orderRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new IllegalArgumentException("Order not found"));

        OrderStatus currentStatus = order.getStatus();

        if (!isValidTransition(currentStatus, newStatus)) {
            throw new IllegalArgumentException(
                    "Cannot change order status from " +
                    currentStatus + " to " + newStatus);
        }

        // Restore stock only when an order is cancelled.
        if (newStatus == OrderStatus.CANCELLED) {

            List<OrderItem> sortedItems = order.getItems().stream()
                    .sorted(Comparator.comparing(
                            item -> item.getProduct().getId().toString()))
                    .toList();

            for (OrderItem item : sortedItems) {

                Inventory inventory = inventoryRepository
                        .findByProductAndWarehouseForUpdate(
                                item.getProduct().getId(),
                                order.getWarehouse().getId())
                        .orElseThrow(() -> new IllegalArgumentException(
                                "Inventory record not found for product: " +
                                item.getProduct().getId()));

                int before = inventory.getQuantity();
                int after = Math.addExact(before, item.getQuantity());
                inventory.setQuantity(after);

                movementService.record(item.getProduct(), order.getWarehouse(),
                        "ORDER_RESTORATION", before, after,
                        "Stock restored for cancelled order " + order.getOrderNumber(),
                        currentAuditActor(), "ORDER", order.getId());
            }
        }

        order.setStatus(newStatus);

        Order updatedOrder = orderRepository.save(order);

        return OrderResponse.from(updatedOrder);
    }

    private boolean isValidTransition(
            OrderStatus current,
            OrderStatus next) {

        return switch (current) {
            case PENDING ->
                    next == OrderStatus.CONFIRMED ||
                    next == OrderStatus.CANCELLED;

            case CONFIRMED ->
                    next == OrderStatus.PROCESSING ||
                    next == OrderStatus.CANCELLED;

            case PROCESSING ->
                    next == OrderStatus.SHIPPED ||
                    next == OrderStatus.CANCELLED;

            case SHIPPED ->
                    next == OrderStatus.DELIVERED;

            case DELIVERED, CANCELLED -> false;
        };
    }

    private String currentAuditActor() {
        var authentication =
                org.springframework.security.core.context.SecurityContextHolder
                        .getContext().getAuthentication();
        return authentication == null || !authentication.isAuthenticated()
                ? "SYSTEM" : authentication.getName();
    }
}
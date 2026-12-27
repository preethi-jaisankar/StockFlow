package com.stockflow.dto;

import java.util.List;
import java.util.UUID;

public record CreateOrderRequest(
    String customerName,
    String customerEmail,
    UUID warehouseId,
    String notes,
    List<OrderItemRequest> items
) {}

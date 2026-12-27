package com.stockflow.dto;

import java.util.UUID;

public record OrderItemRequest(
    UUID productId,
    Integer quantity
) {}

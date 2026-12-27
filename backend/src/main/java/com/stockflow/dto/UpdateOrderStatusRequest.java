package com.stockflow.dto;

import com.stockflow.entity.OrderStatus;

public record UpdateOrderStatusRequest(
        OrderStatus status
) {
}
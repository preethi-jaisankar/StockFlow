package com.stockflow.controller;

import com.stockflow.dto.CreateOrderRequest;
import com.stockflow.dto.OrderResponse;
import com.stockflow.dto.UpdateOrderStatusRequest;
import com.stockflow.security.RolePermissions;
import com.stockflow.service.OrderService;

import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orders")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"})
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    @PreAuthorize(RolePermissions.STAFF)
    public OrderResponse createOrder(
            @RequestBody CreateOrderRequest request,
            Authentication authentication) {
        return orderService.createOrder(request, authentication.getName());
    }

    @GetMapping
    @PreAuthorize(RolePermissions.VIEWER)
    public List<OrderResponse> getAllOrders() {
        return orderService.getAllOrders();
    }

    @GetMapping("/{id}")
    @PreAuthorize(RolePermissions.VIEWER)
    public OrderResponse getOrderById(@PathVariable UUID id) {
        return orderService.getOrderById(id);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize(RolePermissions.MANAGER)
    public OrderResponse updateOrderStatus(
            @PathVariable UUID id,
            @RequestBody UpdateOrderStatusRequest request) {
        return orderService.updateOrderStatus(id, request.status());
    }
}
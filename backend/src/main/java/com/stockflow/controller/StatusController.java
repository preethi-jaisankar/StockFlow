
package com.stockflow.controller;

import java.time.Instant;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class StatusController {

    @GetMapping("/status")
    public Map<String, Object> status() {
        return Map.of(
                "application", "StockFlow",
                "description",
                "Intelligent Inventory and Order Management System",
                "version", "1.0.0",
                "status", "RUNNING",
                "timestamp", Instant.now().toString()
        );
    }
}

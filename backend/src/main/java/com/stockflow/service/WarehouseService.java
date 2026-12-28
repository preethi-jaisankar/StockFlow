package com.stockflow.service;

import com.stockflow.entity.Warehouse;
import com.stockflow.repository.WarehouseRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.UUID;

@Service
public class WarehouseService {
    private final WarehouseRepository warehouseRepository;

    public WarehouseService(WarehouseRepository warehouseRepository) {
        this.warehouseRepository = warehouseRepository;
    }

    public List<Warehouse> getAllWarehouses() {
        return warehouseRepository.findAll();
    }

    public Warehouse getWarehouseById(UUID id) {
        return warehouseRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Warehouse not found"));
    }

    @Transactional
    public Warehouse createWarehouse(String name, String code, String address) {
        if (name == null || name.isBlank()) throw new IllegalArgumentException("Warehouse name is required");
        if (code == null || code.isBlank()) throw new IllegalArgumentException("Warehouse code is required");

        String normalizedCode = code.trim().toUpperCase();
        if (warehouseRepository.existsByCode(normalizedCode)) {
            throw new IllegalArgumentException("Warehouse code already exists");
        }

        Warehouse warehouse = new Warehouse();
        warehouse.setName(name.trim());
        warehouse.setCode(normalizedCode);
        warehouse.setAddress(address == null || address.isBlank() ? null : address.trim());
        warehouse.setActive(true);
        return warehouseRepository.save(warehouse);
    }
}
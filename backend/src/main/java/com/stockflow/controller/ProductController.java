
package com.stockflow.controller;

import com.stockflow.entity.Product;
import com.stockflow.service.ProductService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/products")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    public record ProductResponse(
            UUID id,
            String sku,
            String name,
            String description,
            UUID categoryId,
            String categoryName,
            BigDecimal unitPrice,
            Integer reorderLevel,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ProductResponse from(Product product) {
            return new ProductResponse(
                    product.getId(),
                    product.getSku(),
                    product.getName(),
                    product.getDescription(),
                    product.getCategory() != null ? product.getCategory().getId() : null,
                    product.getCategory() != null ? product.getCategory().getName() : null,
                    product.getUnitPrice(),
                    product.getReorderLevel(),
                    product.isActive(),
                    product.getCreatedAt(),
                    product.getUpdatedAt()
            );
        }
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<ProductResponse> getAllProducts() {
        return productService.getAllProducts()
                .stream()
                .map(ProductResponse::from)
                .toList();
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ProductResponse getProductById(@PathVariable UUID id) {
        return ProductResponse.from(productService.getProductById(id));
    }
}

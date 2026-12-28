package com.stockflow.service;

import com.stockflow.entity.Category;
import com.stockflow.repository.CategoryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.UUID;

@Service
public class CategoryService {
    private final CategoryRepository categoryRepository;

    public CategoryService(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    public List<Category> getAllCategories() {
        return categoryRepository.findAll();
    }

    public Category getCategoryById(UUID id) {
        return categoryRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Category not found"));
    }

    @Transactional
    public Category createCategory(String name, String description) {
        if (name == null || name.isBlank()) throw new IllegalArgumentException("Category name is required");

        String normalizedName = name.trim();
        if (categoryRepository.existsByNameIgnoreCase(normalizedName)) {
            throw new IllegalArgumentException("Category name already exists");
        }

        Category category = new Category();
        category.setName(normalizedName);
        category.setDescription(description == null || description.isBlank() ? null : description.trim());
        return categoryRepository.save(category);
    }
}
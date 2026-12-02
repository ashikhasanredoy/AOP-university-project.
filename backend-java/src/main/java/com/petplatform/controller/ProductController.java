package com.petplatform.controller;

import com.petplatform.entity.Product;
import com.petplatform.repository.ProductRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    @Autowired
    private ProductRepository productRepository;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getProducts(
            @RequestParam(value = "category", required = false) String category,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "page_size", defaultValue = "24") int pageSize) {

        int pageIdx = Math.max(0, page - 1);
        Page<Product> result = productRepository.filterProducts(category, search, PageRequest.of(pageIdx, pageSize));

        return ResponseEntity.ok(Map.of(
                "count", result.getTotalElements(),
                "total_pages", result.getTotalPages(),
                "results", result.getContent()
        ));
    }

    @GetMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> getProductById(@PathVariable Long id) {
        return productRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createProduct(@RequestBody Product product, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) product.setSellerId(principal.getId());
        product.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(productRepository.save(product));
    }

    @PatchMapping({"/{id}", "/{id}/"})
    @PutMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> updateProduct(@PathVariable Long id, @RequestBody Product updated) {
        return productRepository.findById(id).map(p -> {
            if (updated.getName() != null) p.setName(updated.getName());
            if (updated.getDescription() != null) p.setDescription(updated.getDescription());
            if (updated.getPrice() != null) p.setPrice(updated.getPrice());
            if (updated.getStock() != null) p.setStock(updated.getStock());
            if (updated.getCategory() != null) p.setCategory(updated.getCategory());
            if (updated.getImage() != null) p.setImage(updated.getImage());
            if (updated.getDiscountPercent() != null) p.setDiscountPercent(updated.getDiscountPercent());
            if (updated.getTaxPercent() != null) p.setTaxPercent(updated.getTaxPercent());
            if (updated.getIsFeatured() != null) p.setIsFeatured(updated.getIsFeatured());
            return ResponseEntity.ok(productRepository.save(p));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> deleteProduct(@PathVariable Long id) {
        if (productRepository.existsById(id)) {
            productRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("message", "Product deleted"));
        }
        return ResponseEntity.notFound().build();
    }
}

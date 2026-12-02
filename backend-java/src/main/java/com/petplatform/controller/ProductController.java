package com.petplatform.controller;

import com.petplatform.entity.Product;
import com.petplatform.repository.ProductRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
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

    @PostMapping(value = {"", "/"}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> createProduct(@RequestBody Product product, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) product.setSellerId(principal.getId());
        product.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(productRepository.save(product));
    }

    @PostMapping(value = {"", "/"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> createProductMultipart(MultipartHttpServletRequest request, @AuthenticationPrincipal UserPrincipal principal) {
        Product product = new Product();
        if (principal != null) product.setSellerId(principal.getId());
        product.setName(request.getParameter("name"));
        product.setDescription(request.getParameter("description") != null ? request.getParameter("description") : "");
        product.setCategory(request.getParameter("category") != null ? request.getParameter("category") : "petFood");

        String priceStr = request.getParameter("price");
        if (priceStr != null && !priceStr.isBlank()) {
            product.setPrice(Double.parseDouble(priceStr));
        }
        String stockStr = request.getParameter("stock");
        if (stockStr != null && !stockStr.isBlank()) {
            product.setStock(Integer.parseInt(stockStr));
        }
        String discountStr = request.getParameter("discount_percent");
        if (discountStr != null && !discountStr.isBlank()) {
            product.setDiscountPercent(Integer.parseInt(discountStr));
        }

        MultipartFile imageFile = request.getFile("image");
        if (imageFile != null && !imageFile.isEmpty()) {
            try {
                Path uploadDir = Path.of("uploads/products");
                Files.createDirectories(uploadDir);
                String ext = ".jpg";
                String orig = imageFile.getOriginalFilename();
                if (orig != null && orig.contains(".")) {
                    ext = orig.substring(orig.lastIndexOf("."));
                }
                String fileName = "prod_" + System.currentTimeMillis() + ext;
                Files.write(uploadDir.resolve(fileName), imageFile.getBytes());
                product.setImage("/uploads/products/" + fileName);
            } catch (Exception ignored) {}
        }

        product.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(productRepository.save(product));
    }

    @RequestMapping(value = {"/{id}", "/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT}, consumes = MediaType.APPLICATION_JSON_VALUE)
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

    @RequestMapping(value = {"/{id}", "/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> updateProductMultipart(@PathVariable Long id, MultipartHttpServletRequest request) {
        return productRepository.findById(id).map(p -> {
            String name = request.getParameter("name");
            if (name != null) p.setName(name);
            String desc = request.getParameter("description");
            if (desc != null) p.setDescription(desc);
            String cat = request.getParameter("category");
            if (cat != null) p.setCategory(cat);
            String priceStr = request.getParameter("price");
            if (priceStr != null && !priceStr.isBlank()) p.setPrice(Double.parseDouble(priceStr));
            String stockStr = request.getParameter("stock");
            if (stockStr != null && !stockStr.isBlank()) p.setStock(Integer.parseInt(stockStr));
            String discountStr = request.getParameter("discount_percent");
            if (discountStr != null && !discountStr.isBlank()) p.setDiscountPercent(Integer.parseInt(discountStr));

            MultipartFile imageFile = request.getFile("image");
            if (imageFile != null && !imageFile.isEmpty()) {
                try {
                    Path uploadDir = Path.of("uploads/products");
                    Files.createDirectories(uploadDir);
                    String ext = ".jpg";
                    String orig = imageFile.getOriginalFilename();
                    if (orig != null && orig.contains(".")) ext = orig.substring(orig.lastIndexOf("."));
                    String fileName = "prod_" + System.currentTimeMillis() + ext;
                    Files.write(uploadDir.resolve(fileName), imageFile.getBytes());
                    p.setImage("/uploads/products/" + fileName);
                } catch (Exception ignored) {}
            }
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

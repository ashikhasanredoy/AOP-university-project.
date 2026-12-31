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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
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

    @Autowired
    private JdbcTemplate jdbcTemplate;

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

    @PostMapping({"/checkout", "/checkout/"})
    @SuppressWarnings("unchecked")
    public ResponseEntity<?> checkoutOrder(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }

        List<Map<String, Object>> items = (List<Map<String, Object>>) body.get("items");
        if (items == null || items.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Cart is empty"));
        }

        double totalAmount = 0.0;
        List<Map<String, Object>> resolvedItems = new ArrayList<>();
        for (Map<String, Object> it : items) {
            long pid = ((Number) it.get("product_id")).longValue();
            int qty = it.get("quantity") != null ? ((Number) it.get("quantity")).intValue() : 1;
            List<Map<String, Object>> pRows = jdbcTemplate.queryForList("SELECT id, price, discount_percent, stock FROM products_product WHERE id = ?", pid);
            if (!pRows.isEmpty()) {
                Map<String, Object> p = pRows.get(0);
                double price = p.get("price") != null ? ((Number) p.get("price")).doubleValue() : 0.0;
                int disc = p.get("discount_percent") != null ? ((Number) p.get("discount_percent")).intValue() : 0;
                double unitPrice = disc > 0 ? Math.round(price * (1.0 - disc / 100.0)) : price;
                totalAmount += unitPrice * qty;
                resolvedItems.add(Map.of("product_id", pid, "quantity", qty, "unit_price", unitPrice));
                jdbcTemplate.update("UPDATE products_product SET stock = MAX(0, stock - ?) WHERE id = ?", qty, pid);
            }
        }

        String homeAddress = body.get("home_address") != null ? body.get("home_address").toString() : "";
        String roadNumber = body.get("road_number") != null ? body.get("road_number").toString() : "";
        String contactPhone = body.get("contact_phone") != null ? body.get("contact_phone").toString() : "";
        String shippingEmail = body.get("shipping_email") != null ? body.get("shipping_email").toString() : "";
        String couponCode = body.get("coupon_code") != null ? body.get("coupon_code").toString() : "";
        String customId = "ORD-" + (100000 + (System.currentTimeMillis() % 900000));
        String now = Instant.now().toString();

        jdbcTemplate.update(
                "INSERT INTO products_order (total_amount, status, payment_status, home_address, contact_phone, created_at, updated_at, user_id, road_number, shipping_email, custom_id, coupon_code, discount_amount) " +
                "VALUES (?, 'pending', 'unpaid', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)",
                totalAmount, homeAddress, contactPhone, now, now, principal.getId(), roadNumber, shippingEmail, customId, couponCode);

        Long orderId = jdbcTemplate.queryForObject("SELECT id FROM products_order WHERE user_id = ? ORDER BY id DESC LIMIT 1", Long.class, principal.getId());
        if (orderId != null) {
            for (Map<String, Object> ri : resolvedItems) {
                jdbcTemplate.update(
                        "INSERT INTO products_orderitem (quantity, price_at_purchase, order_id, product_id) VALUES (?, ?, ?, ?)",
                        ri.get("quantity"), ri.get("unit_price"), orderId, ri.get("product_id"));
            }
        }

        Map<String, Object> res = new HashMap<>();
        res.put("id", orderId);
        res.put("custom_id", customId);
        res.put("total_amount", totalAmount);
        res.put("status", "pending");
        res.put("payment_status", "unpaid");
        res.put("home_address", homeAddress);
        res.put("contact_phone", contactPhone);
        return ResponseEntity.status(HttpStatus.CREATED).body(res);
    }

    @GetMapping({"/orders/my", "/orders/my/"})
    public ResponseEntity<?> getMyOrders(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        List<Map<String, Object>> orders = jdbcTemplate.queryForList(
                "SELECT * FROM products_order WHERE user_id = ? ORDER BY id DESC", principal.getId());
        return ResponseEntity.ok(orders);
    }

    /* ═══════════════════════════════════════════════════════════════
       SELLER ANALYTICS & ADMIN ORDER MANAGEMENT
       ═══════════════════════════════════════════════════════════════ */

    @GetMapping({"/seller/analytics/summary", "/seller/analytics/summary/"})
    public ResponseEntity<?> getSellerAnalyticsSummary(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        long sid = principal.getId();
        Integer totalProducts = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM products_product WHERE seller_id = ?", Integer.class, sid);
        List<Map<String, Object>> revRows = jdbcTemplate.queryForList("""
            SELECT COALESCE(SUM(oi.price_at_purchase * oi.quantity), 0) AS total_revenue,
                   COUNT(DISTINCT oi.order_id) AS total_orders,
                   COALESCE(SUM(oi.quantity), 0) AS total_units
            FROM products_orderitem oi
            INNER JOIN products_product p ON oi.product_id = p.id
            INNER JOIN products_order o ON oi.order_id = o.id
            WHERE p.seller_id = ? AND lower(o.status) IN ('delivered', 'completed')
            """, sid);
        Map<String, Object> r = !revRows.isEmpty() ? revRows.get(0) : Map.of();
        return ResponseEntity.ok(Map.of(
                "total_products", totalProducts != null ? totalProducts : 0,
                "total_revenue", r.getOrDefault("total_revenue", 0),
                "total_orders", r.getOrDefault("total_orders", 0),
                "total_units_sold", r.getOrDefault("total_units", 0)
        ));
    }

    @GetMapping({"/seller/analytics/revenue-trend", "/seller/analytics/revenue-trend/"})
    public ResponseEntity<?> getSellerRevenueTrend(
            @RequestParam(value = "range", defaultValue = "30d") String range,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT substr(o.created_at, 1, 10) AS date,
                   COALESCE(SUM(oi.price_at_purchase * oi.quantity), 0) AS revenue,
                   COUNT(DISTINCT o.id) AS orders
            FROM products_orderitem oi
            INNER JOIN products_product p ON oi.product_id = p.id
            INNER JOIN products_order o ON oi.order_id = o.id
            WHERE p.seller_id = ? AND lower(o.status) IN ('delivered', 'completed')
            GROUP BY substr(o.created_at, 1, 10)
            ORDER BY date ASC
            LIMIT 60
            """, principal.getId());
        return ResponseEntity.ok(Map.of("range", range, "trend", rows, "results", rows));
    }

    @GetMapping({"/seller/analytics/best-products", "/seller/analytics/best-products/"})
    public ResponseEntity<?> getSellerBestProducts(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT p.id, p.name, p.price, p.stock, COALESCE(SUM(oi.quantity), 0) AS sold,
                   COALESCE(SUM(oi.price_at_purchase * oi.quantity), 0) AS revenue
            FROM products_product p
            LEFT JOIN products_orderitem oi ON oi.product_id = p.id
            WHERE p.seller_id = ?
            GROUP BY p.id
            ORDER BY sold DESC, revenue DESC
            LIMIT 10
            """, principal.getId());
        return ResponseEntity.ok(rows);
    }

    @GetMapping({"/seller/analytics/low-products", "/seller/analytics/low-products/"})
    public ResponseEntity<?> getSellerLowProducts(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT p.id, p.name, p.price, p.stock, COALESCE(SUM(oi.quantity), 0) AS sold
            FROM products_product p
            LEFT JOIN products_orderitem oi ON oi.product_id = p.id
            WHERE p.seller_id = ?
            GROUP BY p.id
            ORDER BY p.stock ASC, sold ASC
            LIMIT 10
            """, principal.getId());
        return ResponseEntity.ok(rows);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping({"/admin/orders", "/admin/orders/"})
    public ResponseEntity<?> getAdminOrders(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "page_size", defaultValue = "50") int pageSize) {
        int limit = Math.max(1, pageSize);
        int offset = (Math.max(1, page) - 1) * limit;
        Integer total = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM products_order", Integer.class);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT o.*, u.username, u.email
            FROM products_order o
            LEFT JOIN accounts_customuser u ON o.user_id = u.id
            ORDER BY o.id DESC
            LIMIT ? OFFSET ?
            """, limit, offset);
        return ResponseEntity.ok(Map.of("count", total != null ? total : 0, "results", rows));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping({"/orders/{id}/status", "/orders/{id}/status/"})
    public ResponseEntity<?> updateAdminOrderStatus(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        String status = body.get("status") != null ? body.get("status").toString()
                : (body.get("order_status") != null ? body.get("order_status").toString() : null);
        if (status == null || status.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "status is required"));
        }
        int updated = jdbcTemplate.update("UPDATE products_order SET status = ?, updated_at = ? WHERE id = ?", status, Instant.now().toString(), id);
        if (updated == 0) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Order not found"));
        return ResponseEntity.ok(jdbcTemplate.queryForList("SELECT * FROM products_order WHERE id = ?", id).get(0));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping({"/orders/{id}/delete", "/orders/{id}/delete/"})
    public ResponseEntity<?> deleteAdminOrder(@PathVariable Long id) {
        jdbcTemplate.update("DELETE FROM products_order_archived_by WHERE order_id = ?", id);
        jdbcTemplate.update("DELETE FROM products_orderitem WHERE order_id = ?", id);
        jdbcTemplate.update("UPDATE payments_payment SET order_id = NULL WHERE order_id = ?", id);
        jdbcTemplate.update("DELETE FROM products_order WHERE id = ?", id);
        return ResponseEntity.ok(Map.of("ok", true, "deleted_id", id));
    }
}

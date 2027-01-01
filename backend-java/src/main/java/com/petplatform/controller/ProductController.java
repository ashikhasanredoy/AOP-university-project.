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

    @Autowired
    private com.petplatform.service.NotificationService notificationService;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getProducts(
            @RequestParam(value = "category", required = false) String category,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "seller", required = false) Long sellerParam,
            @RequestParam(value = "seller_id", required = false) Long sellerIdParam,
            @RequestParam(value = "mine", required = false) Boolean mine,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "page_size", defaultValue = "24") int pageSize,
            @AuthenticationPrincipal UserPrincipal principal) {

        Long sellerId = sellerParam != null ? sellerParam : sellerIdParam;
        if (Boolean.TRUE.equals(mine) && principal != null) {
            sellerId = principal.getId();
        }

        if (sellerId != null) {
            int pageNum = Math.max(1, page);
            int limit = Math.max(1, pageSize);
            int offset = (pageNum - 1) * limit;

            StringBuilder where = new StringBuilder(" WHERE seller_id = ? ");
            List<Object> params = new ArrayList<>();
            params.add(sellerId);

            if (category != null && !category.trim().isEmpty()) {
                where.append(" AND lower(COALESCE(category, '')) = ? ");
                params.add(category.trim().toLowerCase());
            }
            if (search != null && !search.trim().isEmpty()) {
                String like = "%" + search.trim().toLowerCase() + "%";
                where.append(" AND (lower(COALESCE(name,'')) LIKE ? OR lower(COALESCE(brand,'')) LIKE ? OR lower(COALESCE(description,'')) LIKE ?) ");
                params.add(like);
                params.add(like);
                params.add(like);
            }

            Integer totalObj = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM products_product " + where, Integer.class, params.toArray());
            long total = totalObj != null ? totalObj : 0L;
            int totalPages = (int) Math.max(1, Math.ceil((double) total / limit));

            List<Object> rowParams = new ArrayList<>(params);
            rowParams.add(limit);
            rowParams.add(offset);
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT * FROM products_product " + where + " ORDER BY id DESC LIMIT ? OFFSET ?",
                    rowParams.toArray());
            for (Map<String, Object> r : rows) {
                double price = r.get("price") instanceof Number n ? n.doubleValue() : 0.0;
                int disc = r.get("discount_percent") instanceof Number n ? n.intValue() : 0;
                r.put("final_price", disc > 0 ? Math.round(price * (1.0 - disc / 100.0)) : price);
                r.put("is_featured", r.get("is_featured") instanceof Number n && n.intValue() != 0);
            }

            return ResponseEntity.ok(Map.of(
                    "count", total,
                    "total_pages", totalPages,
                    "results", rows
            ));
        }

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
        String taxStr = request.getParameter("tax_percent") != null ? request.getParameter("tax_percent") : request.getParameter("tax_rate");
        if (taxStr != null && !taxStr.isBlank()) {
            try { product.setTaxPercent((int) Math.round(Double.parseDouble(taxStr))); } catch (Exception ignored) {}
        }
        if (request.getParameter("brand") != null) product.setBrand(request.getParameter("brand"));
        if (request.getParameter("weight") != null) product.setWeight(request.getParameter("weight"));
        String prodDate = request.getParameter("production_date") != null ? request.getParameter("production_date") : request.getParameter("manufacturing_date");
        if (prodDate != null && !prodDate.isBlank()) product.setProductionDate(prodDate);
        String expDate = request.getParameter("expiry_date");
        if (expDate != null && !expDate.isBlank()) product.setExpiryDate(expDate);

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
    public ResponseEntity<?> updateProduct(@PathVariable Long id, @RequestBody Product updated, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return productRepository.findById(id).map(p -> {
            if (!"admin".equalsIgnoreCase(principal.getRole()) && (p.getSellerId() == null || !p.getSellerId().equals(principal.getId()))) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "You can only edit your own products."));
            }
            if (updated.getName() != null) p.setName(updated.getName());
            if (updated.getDescription() != null) p.setDescription(updated.getDescription());
            if (updated.getPrice() != null) p.setPrice(updated.getPrice());
            if (updated.getStock() != null) p.setStock(updated.getStock());
            if (updated.getCategory() != null) p.setCategory(updated.getCategory());
            if (updated.getImage() != null) p.setImage(updated.getImage());
            if (updated.getDiscountPercent() != null) p.setDiscountPercent(updated.getDiscountPercent());
            if (updated.getTaxPercent() != null) p.setTaxPercent(updated.getTaxPercent());
            if (updated.getBrand() != null) p.setBrand(updated.getBrand());
            if (updated.getWeight() != null) p.setWeight(updated.getWeight());
            if (updated.getProductionDate() != null) p.setProductionDate(updated.getProductionDate());
            if (updated.getExpiryDate() != null) p.setExpiryDate(updated.getExpiryDate());
            if (updated.getIsFeatured() != null) p.setIsFeatured(updated.getIsFeatured());
            return ResponseEntity.ok(productRepository.save(p));
        }).orElse(ResponseEntity.notFound().build());
    }

    @RequestMapping(value = {"/{id}", "/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> updateProductMultipart(@PathVariable Long id, MultipartHttpServletRequest request, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return productRepository.findById(id).map(p -> {
            if (!"admin".equalsIgnoreCase(principal.getRole()) && (p.getSellerId() == null || !p.getSellerId().equals(principal.getId()))) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "You can only edit your own products."));
            }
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
            String taxStr = request.getParameter("tax_percent") != null ? request.getParameter("tax_percent") : request.getParameter("tax_rate");
            if (taxStr != null && !taxStr.isBlank()) {
                try { p.setTaxPercent((int) Math.round(Double.parseDouble(taxStr))); } catch (Exception ignored) {}
            }
            if (request.getParameter("brand") != null) p.setBrand(request.getParameter("brand"));
            if (request.getParameter("weight") != null) p.setWeight(request.getParameter("weight"));
            String prodDate = request.getParameter("production_date") != null ? request.getParameter("production_date") : request.getParameter("manufacturing_date");
            if (prodDate != null) p.setProductionDate(prodDate.isBlank() ? null : prodDate);
            String expDate = request.getParameter("expiry_date");
            if (expDate != null) p.setExpiryDate(expDate.isBlank() ? null : expDate);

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
    public ResponseEntity<?> deleteProduct(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        Optional<Product> opt = productRepository.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        Product p = opt.get();
        if (!"admin".equalsIgnoreCase(principal.getRole()) && (p.getSellerId() == null || !p.getSellerId().equals(principal.getId()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "You can only delete your own products."));
        }
        productRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Product deleted"));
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
            List<Map<String, Object>> pRows = jdbcTemplate.queryForList("SELECT id, seller_id, price, discount_percent, stock FROM products_product WHERE id = ?", pid);
            if (!pRows.isEmpty()) {
                Map<String, Object> p = pRows.get(0);
                double price = p.get("price") != null ? ((Number) p.get("price")).doubleValue() : 0.0;
                int disc = p.get("discount_percent") != null ? ((Number) p.get("discount_percent")).intValue() : 0;
                double unitPrice = disc > 0 ? Math.round(price * (1.0 - disc / 100.0)) : price;
                totalAmount += unitPrice * qty;
                Map<String, Object> ri = new LinkedHashMap<>();
                ri.put("product_id", pid);
                ri.put("seller_id", p.get("seller_id"));
                ri.put("quantity", qty);
                ri.put("unit_price", unitPrice);
                resolvedItems.add(ri);
                jdbcTemplate.update("UPDATE products_product SET stock = MAX(0, stock - ?) WHERE id = ?", qty, pid);
            }
        }

        String homeAddress = body.get("home_address") != null ? body.get("home_address").toString() : "";
        String roadNumber = body.get("road_number") != null ? body.get("road_number").toString() : "";
        String contactPhone = body.get("contact_phone") != null ? body.get("contact_phone").toString() : "";
        String shippingEmail = body.get("shipping_email") != null ? body.get("shipping_email").toString() : "";
        String couponCode = body.get("coupon_code") != null ? body.get("coupon_code").toString().trim().toUpperCase() : "";
        double discountAmount = 0.0;

        if (!couponCode.isBlank()) {
            List<Map<String, Object>> cRows = jdbcTemplate.queryForList(
                    "SELECT * FROM promotions_coupon WHERE upper(code) = ? AND COALESCE(is_active, 1) != 0 ORDER BY id DESC LIMIT 1",
                    couponCode);
            if (!cRows.isEmpty()) {
                Map<String, Object> c = cRows.get(0);
                Long cSellerId = c.get("seller_id") instanceof Number n ? n.longValue() : null;
                String applyTo = c.get("apply_to") != null ? c.get("apply_to").toString().toLowerCase() : "all";
                Long targetId = c.get("target_id") instanceof Number n ? n.longValue() : null;
                String dType = c.get("discount_type") != null ? c.get("discount_type").toString().toLowerCase() : "percentage";
                double dVal = c.get("discount_value") instanceof Number n ? n.doubleValue() : 0.0;
                int uLimit = c.get("usage_limit") instanceof Number n ? n.intValue() : 0;
                int uCount = c.get("usage_count") instanceof Number n ? n.intValue() : 0;
                boolean expired = false;
                if (c.get("expiry_date") != null && !c.get("expiry_date").toString().isBlank()) {
                    try {
                        String es = c.get("expiry_date").toString().trim();
                        expired = java.time.LocalDate.parse(es.length() >= 10 ? es.substring(0, 10) : es).isBefore(java.time.LocalDate.now());
                    } catch (Exception ignored) {}
                }
                if (!expired && (uLimit <= 0 || uCount < uLimit)) {
                    double eligibleSub = 0.0;
                    for (Map<String, Object> ri : resolvedItems) {
                        Long pSellerId = ri.get("seller_id") instanceof Number n ? n.longValue() : null;
                        Long pId = ((Number) ri.get("product_id")).longValue();
                        if (cSellerId != null && (pSellerId == null || !cSellerId.equals(pSellerId))) continue;
                        if (("product".equals(applyTo) || "specific_product".equals(applyTo)) && targetId != null && !targetId.equals(pId)) continue;
                        eligibleSub += ((Number) ri.get("unit_price")).doubleValue() * ((Number) ri.get("quantity")).intValue();
                    }
                    if (eligibleSub > 0) {
                        discountAmount = ("percentage".equals(dType) || "percent".equals(dType))
                                ? Math.round((eligibleSub * dVal / 100.0) * 100.0) / 100.0
                                : Math.min(dVal, eligibleSub);
                        totalAmount = Math.max(0.0, totalAmount - discountAmount);
                        jdbcTemplate.update("UPDATE promotions_coupon SET usage_count = COALESCE(usage_count, 0) + 1 WHERE id = ?", c.get("id"));
                    }
                }
            }
        }

        String customId = "ORD-" + (100000 + (System.currentTimeMillis() % 900000));
        String now = Instant.now().toString();

        jdbcTemplate.update(
                "INSERT INTO products_order (total_amount, status, payment_status, home_address, contact_phone, created_at, updated_at, user_id, road_number, shipping_email, custom_id, coupon_code, discount_amount) " +
                "VALUES (?, 'pending', 'unpaid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                totalAmount, homeAddress, contactPhone, now, now, principal.getId(), roadNumber, shippingEmail, customId, couponCode, discountAmount);

        Long orderId = jdbcTemplate.queryForObject("SELECT id FROM products_order WHERE user_id = ? ORDER BY id DESC LIMIT 1", Long.class, principal.getId());
        if (orderId != null) {
            Set<Long> notifiedSellers = new HashSet<>();
            for (Map<String, Object> ri : resolvedItems) {
                jdbcTemplate.update(
                        "INSERT INTO products_orderitem (quantity, price_at_purchase, order_id, product_id) VALUES (?, ?, ?, ?)",
                        ri.get("quantity"), ri.get("unit_price"), orderId, ri.get("product_id"));
                try {
                    List<Map<String, Object>> sRows = jdbcTemplate.queryForList(
                            "SELECT seller_id, name FROM products_product WHERE id = ? LIMIT 1", ri.get("product_id"));
                    if (!sRows.isEmpty() && sRows.get(0).get("seller_id") instanceof Number sn) {
                        long sellerId = sn.longValue();
                        if (notifiedSellers.add(sellerId) && sellerId != principal.getId()) {
                            notificationService.notifyUser(
                                    sellerId, "order", "New Order Received",
                                    "New order " + customId + " placed for " + sRows.get(0).get("name") + " (Qty: " + ri.get("quantity") + ").",
                                    orderId, "order", "/dashboard");
                        }
                    }
                } catch (Exception ignored) {}
            }
            notificationService.notifyUser(
                    principal.getId(), "order", "Order Placed (" + customId + ")",
                    "Your order " + customId + " totaling ৳" + Math.round(totalAmount) + " has been placed and is awaiting confirmation.",
                    orderId, "order", "/dashboard");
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
        List<Map<String, Object>> orders = jdbcTemplate.queryForList("""
                SELECT o.*,
                       COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'Valued Customer') AS customer_name,
                       u.email AS user_email
                FROM products_order o
                LEFT JOIN accounts_customuser u ON o.user_id = u.id
                WHERE o.user_id = ?
                ORDER BY o.id DESC
                """, principal.getId());

        for (Map<String, Object> order : orders) {
            Object oid = order.get("id");
            List<Map<String, Object>> items = jdbcTemplate.queryForList("""
                    SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.price_at_purchase,
                           COALESCE(p.name, 'Pet Product') AS product_name,
                           p.image AS image,
                           p.category AS category
                    FROM products_orderitem oi
                    LEFT JOIN products_product p ON oi.product_id = p.id
                    WHERE oi.order_id = ?
                    ORDER BY oi.id ASC
                    """, oid);
            for (Map<String, Object> it : items) {
                Object imgObj = it.get("image");
                if (imgObj != null) {
                    String img = imgObj.toString().trim();
                    if (!img.isEmpty() && !img.startsWith("http") && !img.startsWith("/")) {
                        it.put("image", "/uploads/" + img);
                    }
                }
            }
            order.put("items", items);
        }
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
        String todayPrefix = java.time.LocalDate.now().toString();
        String monthPrefix = todayPrefix.substring(0, 7);
        List<Map<String, Object>> revRows = jdbcTemplate.queryForList("""
            SELECT COALESCE(SUM(CASE WHEN lower(o.status) IN ('delivered', 'completed') THEN oi.price_at_purchase * oi.quantity ELSE 0 END), 0) AS total_revenue,
                   COALESCE(SUM(CASE WHEN lower(o.status) IN ('delivered', 'completed') AND substr(o.created_at, 1, 10) = ? THEN oi.price_at_purchase * oi.quantity ELSE 0 END), 0) AS today_revenue,
                   COALESCE(SUM(CASE WHEN lower(o.status) IN ('delivered', 'completed') AND substr(o.created_at, 1, 7) = ? THEN oi.price_at_purchase * oi.quantity ELSE 0 END), 0) AS monthly_revenue,
                   COUNT(DISTINCT CASE WHEN lower(o.status) IN ('delivered', 'completed') THEN oi.order_id END) AS total_orders,
                   COUNT(DISTINCT oi.order_id) AS all_orders_count,
                   COUNT(DISTINCT CASE WHEN lower(o.status) = 'pending' THEN oi.order_id END) AS pending_orders,
                   COUNT(DISTINCT CASE WHEN lower(o.status) IN ('cancelled', 'canceled', 'rejected') THEN oi.order_id END) AS cancelled_orders,
                   COALESCE(SUM(CASE WHEN lower(o.status) IN ('delivered', 'completed') THEN oi.quantity ELSE 0 END), 0) AS total_units
            FROM products_orderitem oi
            INNER JOIN products_product p ON oi.product_id = p.id
            INNER JOIN products_order o ON oi.order_id = o.id
            WHERE p.seller_id = ?
            """, todayPrefix, monthPrefix, sid);
        Map<String, Object> r = !revRows.isEmpty() ? revRows.get(0) : Map.of();
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("total_products", totalProducts != null ? totalProducts : 0);
        resp.put("total_revenue", r.getOrDefault("total_revenue", 0));
        resp.put("totalRevenue", r.getOrDefault("total_revenue", 0));
        resp.put("todayRevenue", r.getOrDefault("today_revenue", 0));
        resp.put("monthlyRevenue", r.getOrDefault("monthly_revenue", 0));
        resp.put("total_orders", r.getOrDefault("total_orders", 0));
        resp.put("totalOrders", r.getOrDefault("total_orders", 0));
        resp.put("allOrdersCount", r.getOrDefault("all_orders_count", 0));
        resp.put("pendingOrders", r.getOrDefault("pending_orders", 0));
        resp.put("cancelledOrders", r.getOrDefault("cancelled_orders", 0));
        resp.put("total_units_sold", r.getOrDefault("total_units", 0));
        return ResponseEntity.ok(resp);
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
        return ResponseEntity.ok(rows);
    }

    @GetMapping({"/seller/analytics/best-products", "/seller/analytics/best-products/"})
    public ResponseEntity<?> getSellerBestProducts(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT p.id, p.id AS product_id, p.name, p.name AS product_name, p.image, p.price, p.stock,
                   COALESCE(SUM(oi.quantity), 0) AS sold,
                   COALESCE(SUM(oi.quantity), 0) AS units_sold,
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
            SELECT p.id, p.id AS product_id, p.name, p.name AS product_name, p.image, p.price, p.stock,
                   COALESCE(SUM(oi.quantity), 0) AS sold,
                   COALESCE(SUM(oi.quantity), 0) AS units_sold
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
            @RequestParam(value = "page_size", defaultValue = "500") int pageSize) {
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

    @PatchMapping({"/orders/{id}/status", "/orders/{id}/status/"})
    public ResponseEntity<?> updateOrderStatus(@PathVariable Long id, @RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        boolean isAdmin = "admin".equalsIgnoreCase(principal.getRole());
        Integer sellerMatch = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM products_orderitem oi INNER JOIN products_product p ON oi.product_id = p.id WHERE oi.order_id = ? AND p.seller_id = ?",
                Integer.class, id, principal.getId());
        boolean isSellerOfOrder = sellerMatch != null && sellerMatch > 0;
        if (!isAdmin && !isSellerOfOrder) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "You are not authorized to update this order."));
        }

        String status = body.get("status") != null ? body.get("status").toString().trim().toLowerCase()
                : (body.get("order_status") != null ? body.get("order_status").toString().trim().toLowerCase() : null);
        if (status == null || status.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "status is required"));
        }
        int updated = jdbcTemplate.update("UPDATE products_order SET status = ?, updated_at = ? WHERE id = ?", status, Instant.now().toString(), id);
        if (updated == 0) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Order not found"));
        Map<String, Object> ord = jdbcTemplate.queryForList("SELECT * FROM products_order WHERE id = ?", id).get(0);
        if (ord.get("user_id") instanceof Number uid) {
            String cid = ord.get("custom_id") != null ? ord.get("custom_id").toString() : ("ORD-" + id);
            notificationService.notifyUser(
                    uid.longValue(), "order",
                    "Order " + status.substring(0, 1).toUpperCase() + status.substring(1).toLowerCase(),
                    "Your order " + cid + " status has been updated to " + status.toUpperCase() + ".",
                    id, "order", "/dashboard");
        }
        return ResponseEntity.ok(ord);
    }

    @RequestMapping(value = {"/orders/{id}/cancel", "/orders/{id}/cancel/"}, method = {RequestMethod.POST, RequestMethod.PATCH})
    public ResponseEntity<?> cancelOrder(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, user_id, status, custom_id FROM products_order WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Order not found"));
        Map<String, Object> ord = rows.get(0);
        long ownerId = ord.get("user_id") instanceof Number n ? n.longValue() : -1L;
        if (ownerId != principal.getId() && !"admin".equalsIgnoreCase(principal.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "You can only cancel your own orders."));
        }
        String currStatus = ord.get("status") != null ? ord.get("status").toString().trim().toLowerCase() : "pending";
        if ("cancelled".equals(currStatus) || "canceled".equals(currStatus)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Order is already cancelled."));
        }
        if ("shipped".equals(currStatus) || "delivered".equals(currStatus) || "completed".equals(currStatus)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Cannot cancel an order that has already been " + currStatus + "."));
        }

        jdbcTemplate.update("UPDATE products_order SET status = 'cancelled', updated_at = ? WHERE id = ?", Instant.now().toString(), id);

        // Restore product stock & notify sellers
        String cid = ord.get("custom_id") != null ? ord.get("custom_id").toString() : ("ORD-" + id);
        List<Map<String, Object>> orderItems = jdbcTemplate.queryForList(
                "SELECT oi.product_id, oi.quantity, p.seller_id, p.name FROM products_orderitem oi LEFT JOIN products_product p ON oi.product_id = p.id WHERE oi.order_id = ?",
                id);
        Set<Long> notifiedSellers = new HashSet<>();
        for (Map<String, Object> it : orderItems) {
            if (it.get("product_id") instanceof Number pid && it.get("quantity") instanceof Number qty) {
                jdbcTemplate.update("UPDATE products_product SET stock = COALESCE(stock, 0) + ? WHERE id = ?", qty.intValue(), pid.longValue());
            }
            if (it.get("seller_id") instanceof Number sid) {
                long sellerId = sid.longValue();
                if (notifiedSellers.add(sellerId) && sellerId != principal.getId()) {
                    notificationService.notifyUser(
                            sellerId, "order", "Order Cancelled (" + cid + ")",
                            "Customer cancelled order " + cid + ". Stock has been restored.",
                            id, "order", "/dashboard");
                }
            }
        }
        if (ownerId > 0) {
            notificationService.notifyUser(
                    ownerId, "order", "Order Cancelled (" + cid + ")",
                    "Your order " + cid + " has been cancelled.",
                    id, "order", "/dashboard");
        }
        Map<String, Object> updated = jdbcTemplate.queryForList("SELECT * FROM products_order WHERE id = ?", id).get(0);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping({"/orders/{id}/delete", "/orders/{id}/delete/", "/orders/{id}", "/orders/{id}/"})
    public ResponseEntity<?> deleteAdminOrder(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT user_id, status, custom_id FROM products_order WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Order not found"));
        Map<String, Object> ord = rows.get(0);
        long ownerId = ord.get("user_id") instanceof Number n ? n.longValue() : -1L;
        boolean isAdmin = "admin".equalsIgnoreCase(principal.getRole());
        Integer sellerMatch = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM products_orderitem oi INNER JOIN products_product p ON oi.product_id = p.id WHERE oi.order_id = ? AND p.seller_id = ?",
                Integer.class, id, principal.getId());
        boolean isSellerOfOrder = sellerMatch != null && sellerMatch > 0;
        if (ownerId != principal.getId() && !isAdmin && !isSellerOfOrder) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
        }

        // Restore stock if order wasn't already cancelled or delivered
        String st = ord.get("status") != null ? ord.get("status").toString().trim().toLowerCase() : "";
        if (!"cancelled".equals(st) && !"canceled".equals(st) && !"delivered".equals(st) && !"completed".equals(st)) {
            List<Map<String, Object>> items = jdbcTemplate.queryForList(
                    "SELECT product_id, quantity FROM products_orderitem WHERE order_id = ?", id);
            for (Map<String, Object> it : items) {
                if (it.get("product_id") instanceof Number pid && it.get("quantity") instanceof Number qty) {
                    jdbcTemplate.update("UPDATE products_product SET stock = COALESCE(stock, 0) + ? WHERE id = ?", qty.intValue(), pid.longValue());
                }
            }
        }

        jdbcTemplate.update("DELETE FROM products_order_archived_by WHERE order_id = ?", id);
        jdbcTemplate.update("DELETE FROM products_orderitem WHERE order_id = ?", id);
        jdbcTemplate.update("UPDATE payments_payment SET order_id = NULL WHERE order_id = ?", id);
        jdbcTemplate.update("DELETE FROM products_order WHERE id = ?", id);

        if (isSellerOfOrder && ownerId > 0 && ownerId != principal.getId()) {
            String cid = ord.get("custom_id") != null ? ord.get("custom_id").toString() : ("ORD-" + id);
            notificationService.notifyUser(
                    ownerId, "order", "Order Removed (" + cid + ")",
                    "Order " + cid + " has been removed by the seller.",
                    id, "order", "/dashboard");
        }
        return ResponseEntity.ok(Map.of("ok", true, "deleted_id", id));
    }
}

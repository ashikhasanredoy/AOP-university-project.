package com.petplatform.controller;

import com.petplatform.security.UserPrincipal;
import com.petplatform.service.NotificationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/promotions")
public class PromotionsController {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private NotificationService notificationService;

    // ── Coupons ──

    @GetMapping({"/coupons", "/coupons/"})
    public ResponseEntity<?> getCoupons(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows;
        if ("admin".equalsIgnoreCase(principal.getRole())) {
            rows = jdbcTemplate.queryForList("SELECT * FROM promotions_coupon ORDER BY id DESC");
        } else {
            rows = jdbcTemplate.queryForList("SELECT * FROM promotions_coupon WHERE seller_id = ? ORDER BY id DESC", principal.getId());
        }
        for (Map<String, Object> r : rows) {
            r.put("is_active", r.get("is_active") instanceof Number n && n.intValue() != 0);
        }
        return ResponseEntity.ok(rows);
    }

    @PostMapping({"/coupons", "/coupons/"})
    public ResponseEntity<?> createCoupon(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        String code = str(body, "code", "").toUpperCase();
        if (code.isBlank()) return ResponseEntity.badRequest().body(Map.of("error", "Coupon code is required"));
        String discountType = str(body, "discount_type", "percentage");
        double discountVal = dbl(body.get("discount_value"), 10.0);
        String expiryDate = body.get("expiry_date") != null && !body.get("expiry_date").toString().isBlank()
                ? body.get("expiry_date").toString() : null;
        int usageLimit = integer(body.get("usage_limit"), 100);
        int isActive = boolInt(body.get("is_active"), 1);
        String applyTo = str(body, "apply_to", "all");
        Long targetId = lng(body.get("target_id"));
        String now = Instant.now().toString();

        jdbcTemplate.update("""
            INSERT INTO promotions_coupon
            (code, discount_type, discount_value, expiry_date, usage_limit, usage_count, is_active, apply_to, target_id, created_at, updated_at, seller_id)
            VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)
            """, code, discountType, discountVal, expiryDate, usageLimit, isActive, applyTo, targetId, now, now, principal.getId());
        Long id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        Map<String, Object> saved = jdbcTemplate.queryForList("SELECT * FROM promotions_coupon WHERE id = ?", id).get(0);
        saved.put("is_active", saved.get("is_active") instanceof Number n && n.intValue() != 0);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @RequestMapping(value = {"/coupons/{id}", "/coupons/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<?> updateCoupon(@PathVariable Long id, @RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT * FROM promotions_coupon WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Coupon not found"));
        if (body.containsKey("is_active")) {
            jdbcTemplate.update("UPDATE promotions_coupon SET is_active = ?, updated_at = ? WHERE id = ?",
                    boolInt(body.get("is_active"), 1), Instant.now().toString(), id);
        }
        if (body.containsKey("discount_value")) {
            jdbcTemplate.update("UPDATE promotions_coupon SET discount_value = ?, updated_at = ? WHERE id = ?",
                    dbl(body.get("discount_value"), 10.0), Instant.now().toString(), id);
        }
        Map<String, Object> saved = jdbcTemplate.queryForList("SELECT * FROM promotions_coupon WHERE id = ?", id).get(0);
        saved.put("is_active", saved.get("is_active") instanceof Number n && n.intValue() != 0);
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping({"/coupons/{id}", "/coupons/{id}/"})
    public ResponseEntity<?> deleteCoupon(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        jdbcTemplate.update("DELETE FROM promotions_coupon WHERE id = ?", id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping({"/coupons/validate_coupon", "/coupons/validate_coupon/", "/coupons/validate", "/coupons/validate/"})
    @SuppressWarnings("unchecked")
    public ResponseEntity<?> validateCoupon(@RequestBody Map<String, Object> body) {
        String code = str(body, "code", "").toUpperCase();
        if (code.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Please enter a promo code."));
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM promotions_coupon WHERE upper(code) = ? ORDER BY id DESC LIMIT 1", code);
        if (rows.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid promo code."));
        }
        Map<String, Object> coupon = new LinkedHashMap<>(rows.get(0));
        boolean isActive = !(coupon.get("is_active") instanceof Number n) || n.intValue() != 0;
        if (!isActive) {
            return ResponseEntity.badRequest().body(Map.of("error", "This promo code is currently inactive."));
        }
        Object expObj = coupon.get("expiry_date");
        if (expObj != null && !expObj.toString().isBlank()) {
            try {
                String expStr = expObj.toString().trim();
                java.time.LocalDate expDate = java.time.LocalDate.parse(expStr.length() >= 10 ? expStr.substring(0, 10) : expStr);
                if (expDate.isBefore(java.time.LocalDate.now())) {
                    return ResponseEntity.badRequest().body(Map.of("error", "This promo code has expired."));
                }
            } catch (Exception ignored) {}
        }
        int usageLimit = coupon.get("usage_limit") instanceof Number ul ? ul.intValue() : 0;
        int usageCount = coupon.get("usage_count") instanceof Number uc ? uc.intValue() : 0;
        if (usageLimit > 0 && usageCount >= usageLimit) {
            return ResponseEntity.badRequest().body(Map.of("error", "This promo code has reached its usage limit."));
        }

        Long couponSellerId = coupon.get("seller_id") instanceof Number s ? s.longValue() : null;
        String applyTo = str(coupon, "apply_to", "all").toLowerCase();
        Long targetId = coupon.get("target_id") instanceof Number t ? t.longValue() : null;
        String discountType = str(coupon, "discount_type", "percentage").toLowerCase();
        double discountValue = dbl(coupon.get("discount_value"), 0.0);

        List<Map<String, Object>> cartItems = body.get("items") instanceof List<?> list
                ? (List<Map<String, Object>>) list : List.of();

        double eligibleSubtotal = 0.0;
        List<Long> eligibleItemIds = new ArrayList<>();
        List<String> eligibleItemNames = new ArrayList<>();

        if (!cartItems.isEmpty()) {
            for (Map<String, Object> it : cartItems) {
                Long pid = lng(it.get("product_id") != null ? it.get("product_id") : it.get("id"));
                if (pid == null) continue;
                int qty = integer(it.get("quantity"), 1);
                List<Map<String, Object>> pRows = jdbcTemplate.queryForList(
                        "SELECT id, name, seller_id, price, discount_percent FROM products_product WHERE id = ? LIMIT 1", pid);
                if (pRows.isEmpty()) continue;
                Map<String, Object> p = pRows.get(0);
                Long prodSellerId = p.get("seller_id") instanceof Number ps ? ps.longValue() : null;

                // Seller scope: a shop's promo code only applies to that shop's products
                if (couponSellerId != null && (prodSellerId == null || !couponSellerId.equals(prodSellerId))) {
                    continue;
                }
                // Specific product scope if configured
                if (("product".equals(applyTo) || "specific_product".equals(applyTo)) && targetId != null && !targetId.equals(pid)) {
                    continue;
                }

                double price = dbl(p.get("price"), 0.0);
                int discPct = integer(p.get("discount_percent"), 0);
                double unitPrice = discPct > 0 ? Math.round(price * (1.0 - discPct / 100.0)) : price;
                eligibleSubtotal += unitPrice * qty;
                eligibleItemIds.add(pid);
                eligibleItemNames.add(str(p, "name", "Product #" + pid));
            }

            if (eligibleItemIds.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of(
                        "error", "This promo code is only valid for specific shop items not in your cart."
                ));
            }
        }

        double discountAmount = 0.0;
        if (eligibleSubtotal > 0) {
            if ("percentage".equals(discountType) || "percent".equals(discountType)) {
                discountAmount = Math.round((eligibleSubtotal * discountValue / 100.0) * 100.0) / 100.0;
            } else {
                discountAmount = Math.min(discountValue, eligibleSubtotal);
            }
        }

        coupon.put("is_active", isActive);
        coupon.put("eligible_subtotal", eligibleSubtotal);
        coupon.put("eligible_item_ids", eligibleItemIds);
        coupon.put("eligible_item_names", eligibleItemNames);
        coupon.put("discount_amount", discountAmount);
        return ResponseEntity.ok(coupon);
    }

    // ── Flash Sales ──

    @GetMapping({"/flash-sales", "/flash-sales/"})
    public ResponseEntity<?> getFlashSales(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> sales = "admin".equalsIgnoreCase(principal.getRole())
                ? jdbcTemplate.queryForList("SELECT * FROM promotions_flashsale ORDER BY id DESC")
                : jdbcTemplate.queryForList("SELECT * FROM promotions_flashsale WHERE seller_id = ? ORDER BY id DESC", principal.getId());
        for (Map<String, Object> s : sales) {
            List<Map<String, Object>> prods = jdbcTemplate.queryForList("""
                SELECT fp.*, p.name AS product_name, p.price AS original_price, p.image
                FROM promotions_flashsaleproduct fp
                LEFT JOIN products_product p ON fp.product_id = p.id
                WHERE fp.flash_sale_id = ?
                """, s.get("id"));
            s.put("products", prods);
        }
        return ResponseEntity.ok(sales);
    }

    @PostMapping(value = {"/flash-sales", "/flash-sales/"}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> createFlashSaleJson(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        return handleCreateFlashSale(body, principal);
    }

    @PostMapping(value = {"/flash-sales", "/flash-sales/"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> createFlashSaleMultipart(MultipartHttpServletRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        Map<String, Object> body = new HashMap<>();
        req.getParameterMap().forEach((k, v) -> {
            if (v != null && v.length > 0) body.put(k, v[0]);
        });
        return handleCreateFlashSale(body, principal);
    }

    private ResponseEntity<?> handleCreateFlashSale(Map<String, Object> body, UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        String title = str(body, "title", "Flash Sale");
        String now = Instant.now().toString();
        String startTime = str(body, "start_time", now);
        String endTime = str(body, "end_time", Instant.now().plusSeconds(86400 * 3).toString());

        jdbcTemplate.update(
                "INSERT INTO promotions_flashsale (title, start_time, end_time, created_at, seller_id) VALUES (?, ?, ?, ?, ?)",
                title, startTime, endTime, now, principal.getId());
        Long saleId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);

        // Attach products if provided
        Object prodIdsObj = body.get("product_ids");
        double discountPct = dbl(body.get("discount_percentage") != null ? body.get("discount_percentage") : body.get("discount_percent"), 15.0);
        if (prodIdsObj instanceof Collection<?> col) {
            for (Object item : col) {
                Long pid = lng(item);
                if (pid != null) attachFlashProduct(saleId, pid, discountPct);
            }
        } else if (prodIdsObj != null && !prodIdsObj.toString().isBlank()) {
            String raw = prodIdsObj.toString().replaceAll("[\\[\\]\\s\"]", "");
            for (String part : raw.split(",")) {
                Long pid = lng(part);
                if (pid != null) attachFlashProduct(saleId, pid, discountPct);
            }
        }
        Map<String, Object> saved = jdbcTemplate.queryForList("SELECT * FROM promotions_flashsale WHERE id = ?", saleId).get(0);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    private void attachFlashProduct(Long saleId, Long productId, double discountPct) {
        try {
            List<Map<String, Object>> pRows = jdbcTemplate.queryForList("SELECT price FROM products_product WHERE id = ?", productId);
            double orig = (!pRows.isEmpty() && pRows.get(0).get("price") instanceof Number n) ? n.doubleValue() : 100.0;
            double flashPrice = Math.max(1.0, Math.round(orig * (1.0 - discountPct / 100.0)));
            jdbcTemplate.update("UPDATE products_product SET discount_percent = ? WHERE id = ?", (int) Math.round(discountPct), productId);
            jdbcTemplate.update("""
                INSERT INTO promotions_flashsaleproduct (flash_price, flash_sale_id, product_id)
                VALUES (?, ?, ?)
                """, flashPrice, saleId, productId);
        } catch (Exception ignored) {}
    }

    // ── Featured Products Toggle ──

    @PostMapping({"/featured-products/{id}/toggle_featured", "/featured-products/{id}/toggle_featured/", "/featured-products/{id}/toggle_featured//"})
    public ResponseEntity<?> toggleFeaturedProduct(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT is_featured FROM products_product WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Product not found"));
        int cur = rows.get(0).get("is_featured") instanceof Number n ? n.intValue() : 0;
        int next = cur == 0 ? 1 : 0;
        jdbcTemplate.update("UPDATE products_product SET is_featured = ?, updated_at = ? WHERE id = ?", next, Instant.now().toString(), id);
        return ResponseEntity.ok(Map.of("id", id, "is_featured", next == 1));
    }

    // ── Marketing Notifications ──

    @GetMapping({"/marketing-notifications", "/marketing-notifications/"})
    public ResponseEntity<?> getMarketingNotifications(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(jdbcTemplate.queryForList(
                "SELECT * FROM promotions_marketingnotification WHERE seller_id = ? ORDER BY id DESC", principal.getId()));
    }

    @PostMapping(value = {"/marketing-notifications", "/marketing-notifications/"}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> createMarketingNotifJson(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        return handleCreateMarketingNotif(body, null, principal);
    }

    @PostMapping(value = {"/marketing-notifications", "/marketing-notifications/"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> createMarketingNotifMultipart(MultipartHttpServletRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        Map<String, Object> body = new HashMap<>();
        req.getParameterMap().forEach((k, v) -> {
            if (v != null && v.length > 0) body.put(k, v[0]);
        });
        return handleCreateMarketingNotif(body, req.getFile("image"), principal);
    }

    private ResponseEntity<?> handleCreateMarketingNotif(Map<String, Object> body, MultipartFile imgFile, UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        String title = str(body, "title", "Special Promotion");
        String message = str(body, "message", "");
        String redirectLink = str(body, "redirect_link", "/shop");
        String targetSegment = str(body, "target_segment", "all");
        String imagePath = null;
        if (imgFile != null && !imgFile.isEmpty()) {
            try {
                Path dir = Path.of("uploads/promotions");
                Files.createDirectories(dir);
                String orig = imgFile.getOriginalFilename();
                String ext = (orig != null && orig.contains(".")) ? orig.substring(orig.lastIndexOf(".")) : ".jpg";
                String fname = "promo_" + System.currentTimeMillis() + ext;
                Files.write(dir.resolve(fname), imgFile.getBytes());
                imagePath = "/uploads/promotions/" + fname;
            } catch (Exception ignored) {}
        }
        String now = Instant.now().toString();
        jdbcTemplate.update("""
            INSERT INTO promotions_marketingnotification
            (title, message, image, redirect_link, target_segment, status, is_sent, sent_at, created_at, seller_id)
            VALUES (?, ?, ?, ?, ?, 'draft', 0, NULL, ?, ?)
            """, title, message, imagePath, redirectLink, targetSegment, now, principal.getId());
        Long id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        return ResponseEntity.status(HttpStatus.CREATED).body(
                jdbcTemplate.queryForList("SELECT * FROM promotions_marketingnotification WHERE id = ?", id).get(0));
    }

    @PostMapping({"/marketing-notifications/{id}/send_notification", "/marketing-notifications/{id}/send_notification/"})
    public ResponseEntity<?> sendMarketingNotification(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT * FROM promotions_marketingnotification WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Notification not found"));
        Map<String, Object> n = rows.get(0);
        String title = n.get("title") != null ? n.get("title").toString() : "Special Offer";
        String msg = n.get("message") != null ? n.get("message").toString() : "";
        String url = n.get("redirect_link") != null && !n.get("redirect_link").toString().isBlank() ? n.get("redirect_link").toString() : "/shop";
        String seg = n.get("target_segment") != null ? n.get("target_segment").toString() : "all";
        String roleFilter = "all".equalsIgnoreCase(seg) ? "owner" : seg;

        int delivered = notificationService.notifyByRoleOrAll(roleFilter, title, msg, url);
        String now = Instant.now().toString();
        jdbcTemplate.update("UPDATE promotions_marketingnotification SET status = 'sent', is_sent = 1, sent_at = ? WHERE id = ?", now, id);
        return ResponseEntity.ok(Map.of("ok", true, "delivered", delivered, "status", "sent"));
    }

    private String str(Map<String, Object> m, String key, String def) {
        Object v = m.get(key);
        return (v != null && !v.toString().trim().isEmpty()) ? v.toString().trim() : def;
    }
    private double dbl(Object o, double def) {
        if (o == null) return def;
        try { return Double.parseDouble(o.toString().trim()); } catch (Exception e) { return def; }
    }
    private int integer(Object o, int def) {
        if (o == null) return def;
        try { return Integer.parseInt(o.toString().trim()); } catch (Exception e) { return def; }
    }
    private Long lng(Object o) {
        if (o == null || o.toString().isBlank()) return null;
        try { return Long.parseLong(o.toString().trim()); } catch (Exception e) { return null; }
    }
    private int boolInt(Object o, int def) {
        if (o == null) return def;
        if (o instanceof Boolean b) return b ? 1 : 0;
        String s = o.toString().trim().toLowerCase();
        return ("true".equals(s) || "1".equals(s)) ? 1 : 0;
    }
}

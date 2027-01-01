package com.petplatform.controller;

import com.petplatform.entity.Order;
import com.petplatform.repository.OrderRepository;
import com.petplatform.security.UserPrincipal;
import com.petplatform.service.NotificationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping({"/api/orders", "/api/products/seller-orders"})
public class OrderController {

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private NotificationService notificationService;

    /**
     * For sellers (/api/products/seller-orders/): returns all customer orders containing products owned by this seller,
     * with nested items[] and customer info (fixes #01 Order Inbox & #02 Order History).
     * For admins: returns all orders.
     * For buyers on /api/orders/: returns the buyer's own orders with items[].
     */
    @GetMapping({"", "/", "/history", "/history/"})
    public ResponseEntity<?> getOrders(
            @RequestParam(value = "search", required = false) String search,
            @AuthenticationPrincipal UserPrincipal principal,
            jakarta.servlet.http.HttpServletRequest request) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        String uri = request.getRequestURI();
        boolean isSellerRoute = uri.contains("/seller-orders");
        boolean isHistoryRoute = uri.contains("/history");
        boolean isAdmin = "admin".equalsIgnoreCase(principal.getRole());

        List<Map<String, Object>> orders;
        if (isAdmin && !isSellerRoute) {
            orders = jdbcTemplate.queryForList("""
                SELECT o.*,
                       COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'Customer') AS customer_name,
                       u.email AS customer_email, u.phone AS customer_phone
                FROM products_order o
                LEFT JOIN accounts_customuser u ON o.user_id = u.id
                ORDER BY o.id DESC
                """);
        } else if (isSellerRoute || "seller".equalsIgnoreCase(principal.getRole())) {
            if (isHistoryRoute) {
                orders = jdbcTemplate.queryForList("""
                    SELECT DISTINCT o.*,
                           COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'Customer') AS customer_name,
                           u.email AS customer_email, u.phone AS customer_phone
                    FROM products_order o
                    INNER JOIN products_orderitem oi ON oi.order_id = o.id
                    INNER JOIN products_product p ON oi.product_id = p.id
                    LEFT JOIN accounts_customuser u ON o.user_id = u.id
                    LEFT JOIN products_order_archived_by ab ON ab.order_id = o.id AND ab.customuser_id = ?
                    WHERE p.seller_id = ?
                      AND (lower(COALESCE(o.status,'')) IN ('delivered', 'completed', 'cancelled', 'canceled', 'rejected', 'shipped', 'paid') OR ab.id IS NOT NULL)
                    ORDER BY o.id DESC
                    """, principal.getId(), principal.getId());
            } else {
                orders = jdbcTemplate.queryForList("""
                    SELECT DISTINCT o.*,
                           COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'Customer') AS customer_name,
                           u.email AS customer_email, u.phone AS customer_phone
                    FROM products_order o
                    INNER JOIN products_orderitem oi ON oi.order_id = o.id
                    INNER JOIN products_product p ON oi.product_id = p.id
                    LEFT JOIN accounts_customuser u ON o.user_id = u.id
                    LEFT JOIN products_order_archived_by ab ON ab.order_id = o.id AND ab.customuser_id = ?
                    WHERE p.seller_id = ? AND ab.id IS NULL
                    ORDER BY o.id DESC
                    """, principal.getId(), principal.getId());
            }
        } else {
            orders = jdbcTemplate.queryForList("""
                SELECT o.*,
                       COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'Customer') AS customer_name,
                       u.email AS customer_email
                FROM products_order o
                LEFT JOIN accounts_customuser u ON o.user_id = u.id
                WHERE o.user_id = ?
                ORDER BY o.id DESC
                """, principal.getId());
        }

        String q = search != null ? search.trim().toLowerCase() : "";
        List<Map<String, Object>> filtered = new ArrayList<>();

        for (Map<String, Object> o : orders) {
            if (!q.isEmpty()) {
                String haystack = (
                        String.valueOf(o.getOrDefault("id", "")) + " " +
                        String.valueOf(o.getOrDefault("custom_id", "")) + " " +
                        String.valueOf(o.getOrDefault("customer_name", "")) + " " +
                        String.valueOf(o.getOrDefault("customer_email", "")) + " " +
                        String.valueOf(o.getOrDefault("home_address", "")) + " " +
                        String.valueOf(o.getOrDefault("created_at", "")) + " " +
                        String.valueOf(o.getOrDefault("status", ""))
                ).toLowerCase();
                if (!haystack.contains(q)) continue;
            }

            Object oid = o.get("id");
            List<Map<String, Object>> items;
            if (isSellerRoute && !isAdmin) {
                items = jdbcTemplate.queryForList("""
                    SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.price_at_purchase,
                           COALESCE(p.name, 'Pet Product') AS product_name,
                           p.image AS image, p.category AS category
                    FROM products_orderitem oi
                    INNER JOIN products_product p ON oi.product_id = p.id
                    WHERE oi.order_id = ? AND p.seller_id = ?
                    ORDER BY oi.id ASC
                    """, oid, principal.getId());
            } else {
                items = jdbcTemplate.queryForList("""
                    SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.price_at_purchase,
                           COALESCE(p.name, 'Pet Product') AS product_name,
                           p.image AS image, p.category AS category
                    FROM products_orderitem oi
                    LEFT JOIN products_product p ON oi.product_id = p.id
                    WHERE oi.order_id = ?
                    ORDER BY oi.id ASC
                    """, oid);
            }
            for (Map<String, Object> it : items) {
                Object imgObj = it.get("image");
                if (imgObj != null) {
                    String img = imgObj.toString().trim();
                    if (!img.isEmpty() && !img.startsWith("http") && !img.startsWith("/")) {
                        it.put("image", "/uploads/" + img);
                    }
                }
            }
            o.put("items", items);
            o.put("user_detail", Map.of(
                    "username", o.getOrDefault("customer_name", "Customer"),
                    "email", o.getOrDefault("customer_email", "")
            ));
            filtered.add(o);
        }

        return ResponseEntity.ok(filtered);
    }

    @PostMapping({"/{id}/archive", "/{id}/archive/"})
    public ResponseEntity<?> archiveOrder(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        try {
            Integer exists = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM products_order_archived_by WHERE order_id = ? AND customuser_id = ?",
                    Integer.class, id, principal.getId());
            if (exists == null || exists == 0) {
                jdbcTemplate.update(
                        "INSERT INTO products_order_archived_by (order_id, customuser_id) VALUES (?, ?)",
                        id, principal.getId());
            }
        } catch (Exception ignored) {}
        return ResponseEntity.ok(Map.of("archived", true, "order_id", id));
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createOrder(@RequestBody Order order, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) order.setUserId(principal.getId());
        order.setCustomOrderId("ORD-" + System.currentTimeMillis() % 1000000);
        order.setOrderStatus("pending");
        order.setPaymentStatus("pending");
        order.setCreatedAt(Instant.now().toString());
        Order saved = orderRepository.save(order);
        if (saved.getUserId() != null) {
            notificationService.notifyUser(
                    saved.getUserId(), "order", "Order Placed (" + saved.getCustomOrderId() + ")",
                    "Your order " + saved.getCustomOrderId() + " has been placed successfully.",
                    saved.getId(), "order", "/dashboard");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @RequestMapping(value = {"/{id}", "/{id}/", "/{id}/status", "/{id}/status/", "/{id}/update_status", "/{id}/update_status/"},
            method = {RequestMethod.PATCH, RequestMethod.PUT, RequestMethod.POST})
    public ResponseEntity<?> updateOrderStatus(@PathVariable Long id, @RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        Object stObj = body.get("status") != null ? body.get("status") : body.get("order_status");
        String finalStatus = stObj != null ? stObj.toString().trim().toLowerCase() : null;
        if (finalStatus == null || finalStatus.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "status is required"));
        }
        int updated = jdbcTemplate.update(
                "UPDATE products_order SET status = ?, updated_at = ? WHERE id = ?",
                finalStatus, Instant.now().toString(), id);
        if (updated == 0) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Order not found"));
        Map<String, Object> saved = jdbcTemplate.queryForList("SELECT * FROM products_order WHERE id = ?", id).get(0);
        if (saved.get("user_id") instanceof Number uid) {
            String cid = saved.get("custom_id") != null ? saved.get("custom_id").toString() : ("ORD-" + id);
            String nice = finalStatus.substring(0, 1).toUpperCase() + finalStatus.substring(1);
            notificationService.notifyUser(
                    uid.longValue(), "order", "Order " + nice + " (" + cid + ")",
                    "Your order " + cid + " has been updated to " + finalStatus.toUpperCase() + ".",
                    id, "order", "/dashboard");
        }
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping({"/{id}", "/{id}/", "/{id}/delete", "/{id}/delete/"})
    public ResponseEntity<?> deleteOrder(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT user_id FROM products_order WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Order not found"));
        long ownerId = rows.get(0).get("user_id") instanceof Number n ? n.longValue() : -1L;
        if (ownerId != principal.getId() && !"admin".equalsIgnoreCase(principal.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
        }
        jdbcTemplate.update("DELETE FROM products_order_archived_by WHERE order_id = ?", id);
        jdbcTemplate.update("DELETE FROM products_orderitem WHERE order_id = ?", id);
        jdbcTemplate.update("UPDATE payments_payment SET order_id = NULL WHERE order_id = ?", id);
        jdbcTemplate.update("DELETE FROM products_order WHERE id = ?", id);
        return ResponseEntity.noContent().build();
    }
}

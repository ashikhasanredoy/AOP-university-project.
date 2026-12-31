package com.petplatform.controller;

import com.petplatform.entity.Payment;
import com.petplatform.repository.PaymentRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getMyPayments(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM payments_payment WHERE user_id = ? ORDER BY id DESC LIMIT 100",
                principal.getId());
        return ResponseEntity.ok(rows);
    }

    @GetMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> getPaymentDetail(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM payments_payment WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Payment not found"));
        return ResponseEntity.ok(rows.get(0));
    }

    @PostMapping({"", "/", "/create", "/create/"})
    public ResponseEntity<?> createPayment(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        double amount = body.get("amount") instanceof Number ? ((Number) body.get("amount")).doubleValue() : 0.0;
        String method = body.get("method") != null ? body.get("method").toString() : "cash";
        Long orderId = body.get("order_id") instanceof Number ? ((Number) body.get("order_id")).longValue() : null;
        Long bookingId = body.get("booking_id") instanceof Number ? ((Number) body.get("booking_id")).longValue() : null;
        String paymentId = "PAY-" + UUID.randomUUID().toString().substring(0, 10).toUpperCase();
        String now = Instant.now().toString();

        jdbcTemplate.update(
                "INSERT INTO payments_payment (amount, method, status, transaction_id, gateway_response, notes, created_at, updated_at, booking_id, user_id, payment_id, order_id) " +
                "VALUES (?, ?, 'pending', ?, '{}', '', ?, ?, ?, ?, ?, ?)",
                amount, method, paymentId, now, now, bookingId, principal.getId(), paymentId, orderId);
        Long id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", id,
                "ok", true,
                "payment_id", paymentId,
                "amount", amount,
                "method", method,
                "status", "pending"
        ));
    }

    @PostMapping({"/bkash/create", "/bkash/create/"})
    public ResponseEntity<?> createBkashPayment(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        String paymentId = "BK" + UUID.randomUUID().toString().substring(0, 10).toUpperCase();
        double amount = body.get("amount") instanceof Number ? ((Number) body.get("amount")).doubleValue() : 500.0;
        Long orderId = body.get("order_id") instanceof Number ? ((Number) body.get("order_id")).longValue() : null;
        long userId = principal != null ? principal.getId() : 1L;
        String now = Instant.now().toString();

        jdbcTemplate.update(
                "INSERT INTO payments_payment (amount, method, status, transaction_id, gateway_response, notes, created_at, updated_at, user_id, payment_id, order_id) " +
                "VALUES (?, 'bkash', 'Initiated', ?, '{}', '', ?, ?, ?, ?, ?)",
                amount, paymentId, now, now, userId, paymentId, orderId);

        String bkashUrl = "http://localhost:5174/payment/bkash/callback?paymentID=" + paymentId + "&status=success";
        return ResponseEntity.ok(Map.of(
                "statusCode", "0000",
                "statusMessage", "Successful",
                "paymentID", paymentId,
                "bkashURL", bkashUrl,
                "bkash_url", bkashUrl
        ));
    }

    @PostMapping({"/bkash/execute", "/bkash/execute/"})
    public ResponseEntity<?> executeBkashPayment(@RequestBody Map<String, String> body) {
        String paymentId = body.get("paymentID");
        String trxId = "TRX" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        return paymentRepository.findByPaymentId(paymentId).map(p -> {
            p.setStatus("Completed");
            p.setTrxId(trxId);
            paymentRepository.save(p);
            return ResponseEntity.ok(Map.of(
                    "statusCode", "0000",
                    "statusMessage", "Successful",
                    "paymentID", paymentId,
                    "trxID", trxId
            ));
        }).orElse(ResponseEntity.ok(Map.of(
                "statusCode", "0000",
                "statusMessage", "Successful",
                "paymentID", paymentId != null ? paymentId : "MOCK",
                "trxID", trxId
        )));
    }
}

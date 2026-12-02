package com.petplatform.controller;

import com.petplatform.entity.Payment;
import com.petplatform.repository.PaymentRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    @Autowired
    private PaymentRepository paymentRepository;

    @PostMapping({"/bkash/create", "/bkash/create/"})
    public ResponseEntity<?> createBkashPayment(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        String paymentId = "BK" + UUID.randomUUID().toString().substring(0, 10).toUpperCase();
        Double amount = body.get("amount") instanceof Number ? ((Number) body.get("amount")).doubleValue() : 500.0;

        Payment payment = new Payment();
        payment.setPaymentId(paymentId);
        payment.setAmount(amount);
        payment.setStatus("Initiated");
        payment.setPaymentMethod("bkash");
        payment.setCreatedAt(Instant.now().toString());
        if (principal != null) payment.setUserId(principal.getId());

        paymentRepository.save(payment);

        return ResponseEntity.ok(Map.of(
                "statusCode", "0000",
                "statusMessage", "Successful",
                "paymentID", paymentId,
                "bkashURL", "http://localhost:5174/payment/bkash/callback?paymentID=" + paymentId + "&status=success"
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

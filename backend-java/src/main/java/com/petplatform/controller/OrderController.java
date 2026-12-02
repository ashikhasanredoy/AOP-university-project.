package com.petplatform.controller;

import com.petplatform.entity.Order;
import com.petplatform.repository.OrderRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping({"/api/orders", "/api/products/seller-orders"})
public class OrderController {

    @Autowired
    private OrderRepository orderRepository;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getOrders(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(orderRepository.findByUserId(principal.getId()));
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createOrder(@RequestBody Order order, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) order.setUserId(principal.getId());
        order.setCustomOrderId("ORD-" + System.currentTimeMillis() % 1000000);
        order.setOrderStatus("pending");
        order.setPaymentStatus("pending");
        order.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(orderRepository.save(order));
    }

    @PatchMapping({"/{id}", "/{id}/", "/{id}/status", "/{id}/status/"})
    public ResponseEntity<?> updateOrderStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String status = body.get("status");
        if (status == null) status = body.get("order_status");

        String finalStatus = status;
        return orderRepository.findById(id).map(o -> {
            if (finalStatus != null) o.setOrderStatus(finalStatus);
            return ResponseEntity.ok(orderRepository.save(o));
        }).orElse(ResponseEntity.notFound().build());
    }
}

package com.petplatform.controller;

import com.petplatform.entity.Booking;
import com.petplatform.repository.BookingRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping({"", "/", "/mine", "/mine/"})
    public ResponseEntity<?> getBookings(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(bookingRepository.findByUserId(principal.getId()));
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createBooking(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        Booking booking = new Booking();
        booking.setUserId(principal.getId());

        Long shelterId = parseLong(body.get("shelter_id") != null ? body.get("shelter_id") : body.get("shelter"));
        Long serviceId = parseLong(body.get("service_id") != null ? body.get("service_id") : body.get("service"));
        Long petId = parseLong(body.get("pet_id") != null ? body.get("pet_id") : body.get("pet"));
        Long bootcampId = parseLong(body.get("bootcamp_id") != null ? body.get("bootcamp_id") : body.get("bootcamp"));

        if (shelterId == null && serviceId != null) {
            List<Map<String, Object>> sRows = jdbcTemplate.queryForList(
                    "SELECT shelter_id FROM shelters_service WHERE id = ? LIMIT 1", serviceId);
            if (!sRows.isEmpty() && sRows.get(0).get("shelter_id") != null) {
                shelterId = ((Number) sRows.get(0).get("shelter_id")).longValue();
            }
        }
        if (shelterId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Shelter ID is required"));
        }

        String today = LocalDate.now().toString();
        String startDate = body.get("start_date") != null && !body.get("start_date").toString().isBlank()
                ? body.get("start_date").toString() : today;
        String endDate = body.get("end_date") != null && !body.get("end_date").toString().isBlank()
                ? body.get("end_date").toString() : startDate;

        double totalPrice = 0.0;
        if (body.get("total_price") != null && !body.get("total_price").toString().isBlank()) {
            try { totalPrice = Double.parseDouble(body.get("total_price").toString()); } catch (Exception ignored) {}
        } else if (serviceId != null) {
            List<Map<String, Object>> svcRows = jdbcTemplate.queryForList(
                    "SELECT price, discount_percentage FROM shelters_service WHERE id = ? LIMIT 1", serviceId);
            if (!svcRows.isEmpty()) {
                double base = svcRows.get(0).get("price") instanceof Number ? ((Number) svcRows.get(0).get("price")).doubleValue() : 0.0;
                int disc = svcRows.get(0).get("discount_percentage") instanceof Number ? ((Number) svcRows.get(0).get("discount_percentage")).intValue() : 0;
                double unitPrice = disc > 0 ? Math.round(base * (1.0 - disc / 100.0)) : base;
                long days = 1;
                try {
                    LocalDate sd = LocalDate.parse(startDate.substring(0, 10));
                    LocalDate ed = LocalDate.parse(endDate.substring(0, 10));
                    days = Math.max(1, ChronoUnit.DAYS.between(sd, ed));
                } catch (Exception ignored) {}
                totalPrice = unitPrice * days;
            }
        }

        booking.setShelterId(shelterId);
        booking.setServiceId(serviceId);
        booking.setPetId(petId);
        booking.setBootcampId(bootcampId);
        booking.setStartDate(startDate);
        booking.setEndDate(endDate);
        booking.setTotalPrice(totalPrice);
        booking.setPaymentStatus(body.get("payment_status") != null ? body.get("payment_status").toString() : "pending");
        booking.setSpecialInstructions(body.get("special_instructions") != null ? body.get("special_instructions").toString() : "");
        booking.setShelterNotes(body.get("shelter_notes") != null ? body.get("shelter_notes").toString() : "");
        booking.setTrackingId("TRK" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        booking.setStatus("pending");
        booking.setCreatedAt(Instant.now().toString());
        booking.setUpdatedAt(Instant.now().toString());

        Booking saved = bookingRepository.save(booking);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PatchMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> updateBooking(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return bookingRepository.findById(id).map(b -> {
            if (body.get("status") != null) b.setStatus(body.get("status").toString());
            if (body.get("payment_status") != null) b.setPaymentStatus(body.get("payment_status").toString());
            if (body.get("shelter_notes") != null) b.setShelterNotes(body.get("shelter_notes").toString());
            b.setUpdatedAt(Instant.now().toString());
            return ResponseEntity.ok(bookingRepository.save(b));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> deleteBooking(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        if (!bookingRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Booking not found"));
        }
        jdbcTemplate.update("UPDATE payments_payment SET booking_id = NULL WHERE booking_id = ?", id);
        bookingRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping({"/track", "/track/"})
    public ResponseEntity<?> trackBooking(
            @RequestParam(value = "tracking_id", required = false) String trackingId,
            @RequestParam(value = "order_id", required = false) String orderId) {
        String key = (trackingId != null && !trackingId.isBlank()) ? trackingId : orderId;
        if (key == null || key.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "tracking_id or order_id is required"));
        }
        return bookingRepository.findByTrackingId(key)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    private Long parseLong(Object obj) {
        if (obj == null) return null;
        String s = obj.toString().trim();
        if (s.isEmpty() || "null".equalsIgnoreCase(s)) return null;
        try { return Long.parseLong(s); } catch (Exception e) { return null; }
    }
}

package com.petplatform.controller;

import com.petplatform.entity.Booking;
import com.petplatform.repository.BookingRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    @Autowired
    private BookingRepository bookingRepository;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getBookings(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(bookingRepository.findByUserId(principal.getId()));
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createBooking(@RequestBody Booking booking, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) booking.setUserId(principal.getId());
        booking.setTrackingId("TRK" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        booking.setStatus("confirmed");
        booking.setCreatedAt(Instant.now().toString());
        booking.setUpdatedAt(Instant.now().toString());
        Booking saved = bookingRepository.save(booking);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @GetMapping({"/track", "/track/"})
    public ResponseEntity<?> trackBooking(@RequestParam("tracking_id") String trackingId) {
        return bookingRepository.findByTrackingId(trackingId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}

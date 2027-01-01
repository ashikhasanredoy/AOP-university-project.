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

    @Autowired
    private com.petplatform.service.NotificationService notificationService;

    @GetMapping({"", "/", "/mine", "/mine/"})
    public ResponseEntity<?> getBookings(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT b.*,
                       p.name AS pet_name, p.pet_type, p.breed AS pet_breed, p.photo AS pet_photo,
                       p.age AS pet_age, p.gender AS pet_gender, p.color AS pet_color, p.is_vaccinated AS pet_vaccinated,
                       s.name AS shelter_name, s.location AS shelter_location, s.phone AS shelter_phone,
                       sv.name AS service_name, sv.service_type, sv.price AS service_price,
                       bc.title AS bootcamp_title,
                       COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'User') AS user_name,
                       u.email AS user_email, u.phone AS user_phone, u.location AS user_location, u.avatar AS user_avatar
                FROM bookings_booking b
                LEFT JOIN pets_pet p ON b.pet_id = p.id
                LEFT JOIN shelters_shelter s ON b.shelter_id = s.id
                LEFT JOIN shelters_service sv ON b.service_id = sv.id
                LEFT JOIN bootcamps_bootcamp bc ON b.bootcamp_id = bc.id
                LEFT JOIN accounts_customuser u ON b.user_id = u.id
                WHERE b.user_id = ?
                ORDER BY b.id DESC
                """, principal.getId());
        return ResponseEntity.ok(enrichBookings(rows));
    }

    @GetMapping({"/shelter", "/shelter/"})
    public ResponseEntity<?> getShelterBookings(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT b.*,
                       p.name AS pet_name, p.pet_type, p.breed AS pet_breed, p.photo AS pet_photo,
                       p.age AS pet_age, p.gender AS pet_gender, p.color AS pet_color, p.is_vaccinated AS pet_vaccinated,
                       s.name AS shelter_name, s.location AS shelter_location, s.phone AS shelter_phone,
                       sv.name AS service_name, sv.service_type, sv.price AS service_price,
                       bc.title AS bootcamp_title,
                       COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'User') AS user_name,
                       u.email AS user_email, u.phone AS user_phone, u.location AS user_location, u.avatar AS user_avatar
                FROM bookings_booking b
                INNER JOIN shelters_shelter s ON b.shelter_id = s.id
                LEFT JOIN pets_pet p ON b.pet_id = p.id
                LEFT JOIN shelters_service sv ON b.service_id = sv.id
                LEFT JOIN bootcamps_bootcamp bc ON b.bootcamp_id = bc.id
                LEFT JOIN accounts_customuser u ON b.user_id = u.id
                WHERE s.owner_id = ?
                ORDER BY b.id DESC
                """, principal.getId());
        return ResponseEntity.ok(enrichBookings(rows));
    }

    private String formatAgeDisplay(Object ageObj) {
        if (!(ageObj instanceof Number n)) return "Unknown";
        int months = n.intValue();
        if (months <= 0) return "< 1 mo";
        int yrs = months / 12;
        int rem = months % 12;
        if (yrs > 0 && rem > 0) return yrs + (yrs == 1 ? " yr " : " yrs ") + rem + (rem == 1 ? " mo" : " mos");
        if (yrs > 0) return yrs + (yrs == 1 ? " yr" : " yrs");
        return months + (months == 1 ? " mo" : " mos");
    }

    private List<Map<String, Object>> enrichBookings(List<Map<String, Object>> rows) {
        for (Map<String, Object> r : rows) {
            r.put("pet", r.get("pet_id"));
            r.put("shelter", r.get("shelter_id"));
            r.put("service", r.get("service_id"));
            r.put("bootcamp", r.get("bootcamp_id"));
            if (r.get("pet_id") != null) {
                Map<String, Object> pd = new LinkedHashMap<>();
                pd.put("id", r.get("pet_id"));
                pd.put("name", r.get("pet_name") != null ? r.get("pet_name") : ("Pet #" + r.get("pet_id")));
                pd.put("pet_type", r.get("pet_type"));
                pd.put("breed", r.get("pet_breed"));
                pd.put("age", r.get("pet_age"));
                pd.put("age_display", formatAgeDisplay(r.get("pet_age")));
                pd.put("gender", r.get("pet_gender"));
                pd.put("color", r.get("pet_color"));
                pd.put("is_vaccinated", r.get("pet_vaccinated"));
                pd.put("photo", r.get("pet_photo"));
                r.put("pet_detail", pd);
            }
            if (r.get("shelter_id") != null) {
                Map<String, Object> sd = new LinkedHashMap<>();
                sd.put("id", r.get("shelter_id"));
                sd.put("name", r.get("shelter_name") != null ? r.get("shelter_name") : ("Shelter #" + r.get("shelter_id")));
                sd.put("location", r.get("shelter_location"));
                sd.put("phone", r.get("shelter_phone"));
                r.put("shelter_detail", sd);
            }
            if (r.get("service_id") != null) {
                Map<String, Object> svd = new LinkedHashMap<>();
                svd.put("id", r.get("service_id"));
                svd.put("name", r.get("service_name") != null ? r.get("service_name") : "Shelter Service");
                svd.put("service_type", r.get("service_type"));
                svd.put("price", r.get("service_price"));
                r.put("service_detail", svd);
            }
            if (r.get("bootcamp_id") != null) {
                Map<String, Object> bd = new LinkedHashMap<>();
                bd.put("id", r.get("bootcamp_id"));
                bd.put("title", r.get("bootcamp_title") != null ? r.get("bootcamp_title") : "Bootcamp");
                r.put("bootcamp_detail", bd);
            }
            Map<String, Object> ud = new LinkedHashMap<>();
            ud.put("id", r.get("user_id"));
            ud.put("username", r.getOrDefault("user_name", "User"));
            ud.put("email", r.getOrDefault("user_email", ""));
            ud.put("phone", r.get("user_phone"));
            ud.put("location", r.get("user_location"));
            ud.put("avatar", r.get("user_avatar"));
            r.put("user_detail", ud);
        }
        return rows;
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
        if (saved.getUserId() != null) {
            notificationService.notifyUser(
                    saved.getUserId(), "booking", "Shelter Booking Requested (" + saved.getTrackingId() + ")",
                    "Your shelter booking " + saved.getTrackingId() + " has been submitted and is pending confirmation.",
                    saved.getId(), "booking", "/dashboard");
        }
        if (saved.getShelterId() != null) {
            List<Map<String, Object>> sRows = jdbcTemplate.queryForList(
                    "SELECT owner_id, name FROM shelters_shelter WHERE id = ? LIMIT 1", saved.getShelterId());
            if (!sRows.isEmpty() && sRows.get(0).get("owner_id") instanceof Number ownId) {
                notificationService.notifyUser(
                        ownId.longValue(), "booking", "New Shelter Booking (" + saved.getTrackingId() + ")",
                        "New booking received for " + sRows.get(0).get("name") + ".",
                        saved.getId(), "booking", "/dashboard");
            }
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PatchMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> updateBooking(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return bookingRepository.findById(id).map(b -> {
            String newStatus = body.get("status") != null ? body.get("status").toString() : null;
            if (newStatus != null) b.setStatus(newStatus);
            if (body.get("payment_status") != null) b.setPaymentStatus(body.get("payment_status").toString());
            if (body.get("shelter_notes") != null) b.setShelterNotes(body.get("shelter_notes").toString());
            b.setUpdatedAt(Instant.now().toString());
            Booking saved = bookingRepository.save(b);
            if (newStatus != null && saved.getUserId() != null) {
                String nice = newStatus.substring(0, 1).toUpperCase() + newStatus.substring(1).toLowerCase();
                notificationService.notifyUser(
                        saved.getUserId(), "booking", "Booking " + nice + " (" + saved.getTrackingId() + ")",
                        "Your shelter booking " + saved.getTrackingId() + " is now " + newStatus.toUpperCase() + ".",
                        saved.getId(), "booking", "/dashboard");
            }
            return ResponseEntity.ok(saved);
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
            return ResponseEntity.badRequest().body(Map.of("detail", "Please enter a valid Order or Booking ID."));
        }
        String cleanKey = key.trim().replaceFirst("^#", "");

        // 1. Check shelter bookings by tracking_id
        Optional<Booking> byTrack = bookingRepository.findByTrackingId(cleanKey);
        if (byTrack.isPresent()) {
            return ResponseEntity.ok(byTrack.get());
        }

        // 2. Check shop product orders by custom_id (e.g. ORD-714248) or numeric id
        List<Map<String, Object>> orderRows = jdbcTemplate.queryForList(
                "SELECT * FROM products_order WHERE upper(custom_id) = upper(?) LIMIT 1", cleanKey);
        if (orderRows.isEmpty() && cleanKey.matches("\\d+")) {
            Long numId = Long.parseLong(cleanKey);
            orderRows = jdbcTemplate.queryForList("SELECT * FROM products_order WHERE id = ? LIMIT 1", numId);
            if (orderRows.isEmpty()) {
                Optional<Booking> byId = bookingRepository.findById(numId);
                if (byId.isPresent()) {
                    return ResponseEntity.ok(byId.get());
                }
            }
        }

        if (!orderRows.isEmpty()) {
            Map<String, Object> o = orderRows.get(0);
            Object oid = o.get("id");
            List<Map<String, Object>> items = jdbcTemplate.queryForList("""
                    SELECT oi.id, oi.product_id, oi.quantity, oi.price_at_purchase,
                           COALESCE(p.name, 'Pet Product') AS product_name,
                           p.image AS image
                    FROM products_orderitem oi
                    LEFT JOIN products_product p ON oi.product_id = p.id
                    WHERE oi.order_id = ?
                    ORDER BY oi.id ASC
                    """, oid);

            StringBuilder summary = new StringBuilder();
            for (int i = 0; i < items.size(); i++) {
                if (i > 0) summary.append(", ");
                summary.append(items.get(i).get("product_name"))
                       .append(" (x").append(items.get(i).get("quantity")).append(")");
            }
            String itemSummary = summary.length() > 0 ? summary.toString() : "PawHub Shop Order";

            String rawStatus = o.get("status") != null ? o.get("status").toString().toLowerCase() : "pending";
            String normalizedStatus = switch (rawStatus) {
                case "processing", "shipped", "in_transit" -> "in_progress";
                case "delivered", "completed" -> "completed";
                case "confirmed", "paid" -> "confirmed";
                case "cancelled", "rejected" -> rawStatus;
                default -> "pending";
            };

            Map<String, Object> resp = new LinkedHashMap<>();
            resp.put("id", oid);
            resp.put("tracking_id", o.get("custom_id") != null ? o.get("custom_id") : ("ORD-" + oid));
            resp.put("custom_id", o.get("custom_id"));
            resp.put("order_type", "product");
            resp.put("status", normalizedStatus);
            resp.put("raw_status", rawStatus);
            resp.put("payment_status", o.get("payment_status") != null ? o.get("payment_status") : "unpaid");
            resp.put("total_price", o.get("total_amount"));
            resp.put("total_amount", o.get("total_amount"));
            resp.put("home_address", o.get("home_address"));
            resp.put("contact_phone", o.get("contact_phone"));
            resp.put("created_at", o.get("created_at"));
            resp.put("updated_at", o.get("updated_at"));
            resp.put("start_date", o.get("created_at"));
            resp.put("end_date", o.get("updated_at"));
            resp.put("service_detail", Map.of("name", itemSummary));
            resp.put("shelter_detail", Map.of(
                    "name", "PawHub Pet Shop",
                    "location", o.get("home_address") != null ? o.get("home_address").toString() : "Delivery Address"
            ));
            resp.put("items", items);
            return ResponseEntity.ok(resp);
        }

        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("detail", "No order or booking found with ID '" + cleanKey + "'."));
    }

    private Long parseLong(Object obj) {
        if (obj == null) return null;
        String s = obj.toString().trim();
        if (s.isEmpty() || "null".equalsIgnoreCase(s)) return null;
        try { return Long.parseLong(s); } catch (Exception e) { return null; }
    }
}

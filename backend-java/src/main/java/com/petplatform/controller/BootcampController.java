package com.petplatform.controller;

import com.petplatform.entity.Bootcamp;
import com.petplatform.repository.BootcampRepository;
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
@RequestMapping("/api/bootcamps")
public class BootcampController {

    @Autowired
    private BootcampRepository bootcampRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping({"/status", "/status/"})
    public ResponseEntity<?> getBootcampStatus() {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT is_enabled, disabled_message FROM bootcamps_bootcampsetting WHERE id = 1");
            if (rows.isEmpty()) {
                return ResponseEntity.ok(Map.of("is_enabled", true, "message", ""));
            }
            int isEnabledInt = ((Number) rows.get(0).getOrDefault("is_enabled", 1)).intValue();
            boolean isEnabled = isEnabledInt == 1;
            String message = (String) rows.get(0).getOrDefault("disabled_message", "All bootcamp events and training workshops are currently paused by administration. Please check back soon!");
            return ResponseEntity.ok(Map.of("is_enabled", isEnabled, "message", message));
        } catch (Exception ex) {
            return ResponseEntity.ok(Map.of("is_enabled", true, "message", ""));
        }
    }

    @GetMapping({"", "/"})
    public ResponseEntity<?> getBootcamps(
            @RequestParam(value = "all", required = false) String all,
            @AuthenticationPrincipal UserPrincipal principal) {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT is_enabled FROM bootcamps_bootcampsetting WHERE id = 1");
            if (!rows.isEmpty()) {
                int isEnabled = ((Number) rows.get(0).getOrDefault("is_enabled", 1)).intValue();
                if (isEnabled == 0 && !"admin".equalsIgnoreCase(all)) {
                    return ResponseEntity.ok(Collections.emptyList());
                }
            }
        } catch (Exception ignored) {}

        long uid = principal != null ? principal.getId() : -1L;
        List<Map<String, Object>> list = jdbcTemplate.queryForList(
                "SELECT b.*, COALESCE(s.name, 'PawHub Shelter') AS shelter_name, " +
                "(SELECT COUNT(*) FROM bootcamps_bootcamp_marked_by m WHERE m.bootcamp_id = b.id) AS enrolled_count, " +
                "(SELECT COUNT(*) FROM bootcamps_bootcamp_marked_by m WHERE m.bootcamp_id = b.id AND m.customuser_id = ?) AS user_marked " +
                "FROM bootcamps_bootcamp b " +
                "LEFT JOIN shelters_shelter s ON b.shelter_id = s.id " +
                "ORDER BY b.id DESC", uid);

        java.time.LocalDate today = java.time.LocalDate.now();
        for (Map<String, Object> item : list) {
            int cap = item.get("capacity") != null ? ((Number) item.get("capacity")).intValue() : 30;
            int enrolled = item.get("enrolled_count") != null ? ((Number) item.get("enrolled_count")).intValue() : 0;
            boolean isMarked = item.get("user_marked") != null && ((Number) item.get("user_marked")).intValue() > 0;
            boolean isPaid = item.get("is_paid") != null && ((Number) item.get("is_paid")).intValue() == 1;
            item.put("is_paid", isPaid);
            item.put("is_marked", isMarked);
            item.put("enrolled_count", enrolled);
            item.put("seats_left", Math.max(0, cap - enrolled));
            item.put("is_full", enrolled >= cap);
            String timeline = computeTimeline(item.get("start_date"), item.get("end_date"), today);
            item.put("timeline_status", timeline);
            item.put("status", timeline);
        }
        return ResponseEntity.ok(list);
    }

    @PostMapping({"/{id}/toggle_calendar", "/{id}/toggle_calendar/"})
    public ResponseEntity<?> toggleCalendar(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        long userId = principal.getId();
        Integer existing = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM bootcamps_bootcamp_marked_by WHERE bootcamp_id = ? AND customuser_id = ?",
                Integer.class, id, userId);

        boolean nowMarked;
        if (existing != null && existing > 0) {
            jdbcTemplate.update("DELETE FROM bootcamps_bootcamp_marked_by WHERE bootcamp_id = ? AND customuser_id = ?", id, userId);
            nowMarked = false;
        } else {
            jdbcTemplate.update("INSERT INTO bootcamps_bootcamp_marked_by (bootcamp_id, customuser_id) VALUES (?, ?)", id, userId);
            nowMarked = true;
        }

        Integer enrolled = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM bootcamps_bootcamp_marked_by WHERE bootcamp_id = ?", Integer.class, id);
        int enrolledCount = enrolled != null ? enrolled : 0;
        Integer cap = jdbcTemplate.queryForObject(
                "SELECT capacity FROM bootcamps_bootcamp WHERE id = ?", Integer.class, id);
        int capacity = cap != null ? cap : 30;

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "is_marked", nowMarked,
                "enrolled_count", enrolledCount,
                "seats_left", Math.max(0, capacity - enrolledCount),
                "message", nowMarked ? "Added to your calendar!" : "Removed from your calendar"
        ));
    }

    @GetMapping({"/my_calendar", "/my_calendar/"})
    public ResponseEntity<?> getMyCalendarBootcamps(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT b.*, COALESCE(s.name, 'PawHub Shelter') AS shelter_name,
                   (SELECT COUNT(*) FROM bootcamps_bootcamp_marked_by m2 WHERE m2.bootcamp_id = b.id) AS enrolled_count
            FROM bootcamps_bootcamp b
            INNER JOIN bootcamps_bootcamp_marked_by m ON m.bootcamp_id = b.id
            LEFT JOIN shelters_shelter s ON b.shelter_id = s.id
            WHERE m.customuser_id = ?
            ORDER BY b.start_date ASC
            """, principal.getId());
        for (Map<String, Object> item : rows) {
            item.put("is_marked", true);
        }
        return ResponseEntity.ok(rows);
    }

    @GetMapping({"/metrics", "/metrics/"})
    public ResponseEntity<?> getBootcampMetrics(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        Integer total = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM bootcamps_bootcamp", Integer.class);
        Integer totalEnrollments = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM bootcamps_bootcamp_marked_by", Integer.class);
        List<Map<String, Object>> dates = jdbcTemplate.queryForList("SELECT start_date, end_date FROM bootcamps_bootcamp");
        java.time.LocalDate today = java.time.LocalDate.now();
        int ongoing = 0, upcoming = 0, completed = 0;
        for (Map<String, Object> row : dates) {
            String t = computeTimeline(row.get("start_date"), row.get("end_date"), today);
            if ("ongoing".equals(t)) ongoing++;
            else if ("upcoming".equals(t)) upcoming++;
            else completed++;
        }
        return ResponseEntity.ok(Map.of(
                "total_bootcamps", total != null ? total : 0,
                "total_enrollments", totalEnrollments != null ? totalEnrollments : 0,
                "ongoing", ongoing,
                "running", ongoing,
                "upcoming", upcoming,
                "completed", completed,
                "previous", completed
        ));
    }

    private String computeTimeline(Object startObj, Object endObj, java.time.LocalDate today) {
        try {
            String sStr = startObj != null ? startObj.toString().trim() : "";
            String eStr = endObj != null ? endObj.toString().trim() : "";
            java.time.LocalDate start = sStr.length() >= 10 ? java.time.LocalDate.parse(sStr.substring(0, 10)) : today;
            java.time.LocalDate end = eStr.length() >= 10 ? java.time.LocalDate.parse(eStr.substring(0, 10)) : start;
            if (today.isBefore(start)) return "upcoming";
            if (today.isAfter(end)) return "completed";
            return "ongoing";
        } catch (Exception e) {
            return "upcoming";
        }
    }

    @GetMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> getBootcampById(@PathVariable Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT b.*, COALESCE(s.name, 'PawHub Shelter') AS shelter_name,
                   (SELECT COUNT(*) FROM bootcamps_bootcamp_marked_by m WHERE m.bootcamp_id = b.id) AS enrolled_count
            FROM bootcamps_bootcamp b
            LEFT JOIN shelters_shelter s ON b.shelter_id = s.id
            WHERE b.id = ? LIMIT 1
            """, id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Bootcamp not found"));
        return ResponseEntity.ok(rows.get(0));
    }

    @RequestMapping(value = {"/{id}", "/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<?> updateBootcamp(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return bootcampRepository.findById(id).map(b -> {
            if (body.get("title") != null) b.setTitle(body.get("title").toString());
            if (body.get("description") != null) b.setDescription(body.get("description").toString());
            if (body.get("location") != null) b.setLocation(body.get("location").toString());
            if (body.get("bootcamp_type") != null) b.setBootcampType(body.get("bootcamp_type").toString());
            if (body.get("start_date") != null) b.setStartDate(body.get("start_date").toString());
            if (body.get("end_date") != null) b.setEndDate(body.get("end_date").toString());
            if (body.get("capacity") != null && !body.get("capacity").toString().isBlank()) {
                try { b.setCapacity(Integer.parseInt(body.get("capacity").toString())); } catch (Exception ignored) {}
            }
            if (body.get("price") != null && !body.get("price").toString().isBlank()) {
                try { b.setPrice(Double.parseDouble(body.get("price").toString())); } catch (Exception ignored) {}
            }
            return ResponseEntity.ok(bootcampRepository.save(b));
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping({"/{id}/participants", "/{id}/participants/"})
    public ResponseEntity<?> getBootcampParticipants(@PathVariable Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.phone,
                   COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username) AS full_name
            FROM bootcamps_bootcamp_marked_by m
            INNER JOIN accounts_customuser u ON m.customuser_id = u.id
            WHERE m.bootcamp_id = ?
            ORDER BY m.id DESC
            """, id);
        return ResponseEntity.ok(Map.of("count", rows.size(), "participants", rows, "results", rows));
    }

    @GetMapping({"/mine", "/mine/"})
    public ResponseEntity<?> getMyBootcamps(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT b.*, s.name AS shelter_name, " +
                "(SELECT COUNT(*) FROM bootcamps_bootcamp_marked_by m WHERE m.bootcamp_id = b.id) AS enrolled_count " +
                "FROM bootcamps_bootcamp b " +
                "JOIN shelters_shelter s ON b.shelter_id = s.id " +
                "WHERE s.owner_id = ? ORDER BY b.id DESC", principal.getId());
        for (Map<String, Object> item : rows) {
            int cap = item.get("capacity") != null ? ((Number) item.get("capacity")).intValue() : 30;
            int enrolled = item.get("enrolled_count") != null ? ((Number) item.get("enrolled_count")).intValue() : 0;
            boolean isPaid = item.get("is_paid") != null && ((Number) item.get("is_paid")).intValue() == 1;
            item.put("is_paid", isPaid);
            item.put("enrolled_count", enrolled);
            item.put("seats_left", Math.max(0, cap - enrolled));
            item.put("is_full", enrolled >= cap);
        }
        return ResponseEntity.ok(rows);
    }

    @DeleteMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> deleteBootcamp(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        jdbcTemplate.update("DELETE FROM bootcamps_bootcamp_marked_by WHERE bootcamp_id = ?", id);
        jdbcTemplate.update("UPDATE bookings_booking SET bootcamp_id = NULL WHERE bootcamp_id = ?", id);
        int deleted = jdbcTemplate.update("DELETE FROM bootcamps_bootcamp WHERE id = ?", id);
        if (deleted == 0) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Bootcamp not found"));
        }
        return ResponseEntity.noContent().build();
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createBootcamp(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        Bootcamp bootcamp = new Bootcamp();
        bootcamp.setTitle(body.get("title") != null ? body.get("title").toString() : "Pet Bootcamp");
        bootcamp.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        bootcamp.setBootcampType(body.get("bootcamp_type") != null ? body.get("bootcamp_type").toString() : "general");
        bootcamp.setLocation(body.get("location") != null ? body.get("location").toString() : "");
        bootcamp.setStartDate(body.get("start_date") != null ? body.get("start_date").toString() : Instant.now().toString());
        bootcamp.setEndDate(body.get("end_date") != null ? body.get("end_date").toString() : Instant.now().toString());

        Object isPaidObj = body.get("is_paid");
        boolean isPaid = isPaidObj instanceof Boolean ? (Boolean) isPaidObj : (isPaidObj != null && "true".equalsIgnoreCase(isPaidObj.toString()));
        bootcamp.setIsPaid(isPaid);

        Object priceObj = body.get("price");
        double price = 0.0;
        if (priceObj != null && !priceObj.toString().isBlank()) {
            try { price = Double.parseDouble(priceObj.toString()); } catch (Exception ignored) {}
        }
        bootcamp.setPrice(isPaid ? price : 0.0);

        Object capObj = body.get("capacity");
        int capacity = 30;
        if (capObj != null && !capObj.toString().isBlank()) {
            try { capacity = Integer.parseInt(capObj.toString()); } catch (Exception ignored) {}
        }
        bootcamp.setCapacity(capacity);

        Long shelterId = null;
        Object shObj = body.get("shelter_id") != null ? body.get("shelter_id") : body.get("shelter");
        if (shObj != null && !shObj.toString().isBlank()) {
            try { shelterId = Long.parseLong(shObj.toString()); } catch (Exception ignored) {}
        }
        if (shelterId == null && principal != null) {
            List<Map<String, Object>> sRows = jdbcTemplate.queryForList(
                    "SELECT id FROM shelters_shelter WHERE owner_id = ? ORDER BY id DESC LIMIT 1", principal.getId());
            if (!sRows.isEmpty()) {
                shelterId = ((Number) sRows.get(0).get("id")).longValue();
            }
        }
        if (shelterId == null) {
            List<Map<String, Object>> anyShelter = jdbcTemplate.queryForList("SELECT id FROM shelters_shelter ORDER BY id ASC LIMIT 1");
            if (!anyShelter.isEmpty()) {
                shelterId = ((Number) anyShelter.get(0).get("id")).longValue();
            }
        }
        bootcamp.setShelterId(shelterId);
        bootcamp.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(bootcampRepository.save(bootcamp));
    }
}

package com.petplatform.controller;

import com.petplatform.repository.ReviewRepository;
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
@RequestMapping("/api/reviews")
public class ReviewController {

    @Autowired
    private ReviewRepository reviewRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getReviews(
            @RequestParam(value = "shelter", required = false) Long shelterId,
            @RequestParam(value = "review_type", required = false) String reviewType,
            @RequestParam(value = "random", required = false) String random,
            @RequestParam(value = "page_size", required = false) Integer pageSize) {
        if (shelterId != null) {
            return ResponseEntity.ok(jdbcTemplate.queryForList("""
                SELECT r.*, u.username,
                       COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username) AS user_name,
                       u.avatar AS user_avatar,
                       u.location AS user_location,
                       s.name AS shelter_name
                FROM reviews_review r
                LEFT JOIN accounts_customuser u ON r.user_id = u.id
                LEFT JOIN shelters_shelter s ON r.shelter_id = s.id
                WHERE r.shelter_id = ?
                ORDER BY r.id DESC
                """, shelterId));
        }
        if (reviewType != null && !reviewType.isBlank()) {
            return ResponseEntity.ok(jdbcTemplate.queryForList("""
                SELECT r.*, u.username,
                       COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username) AS user_name,
                       u.avatar AS user_avatar,
                       u.location AS user_location,
                       s.name AS shelter_name
                FROM reviews_review r
                LEFT JOIN accounts_customuser u ON r.user_id = u.id
                LEFT JOIN shelters_shelter s ON r.shelter_id = s.id
                WHERE lower(r.review_type) = ?
                ORDER BY r.id DESC
                LIMIT 100
                """, reviewType.toLowerCase()));
        }
        boolean isRandom = "true".equalsIgnoreCase(random) || "1".equals(random);
        int limit = (pageSize != null && pageSize > 0) ? Math.min(pageSize, 200) : 200;
        String orderClause = isRandom ? "ORDER BY RANDOM()" : "ORDER BY r.id DESC";
        return ResponseEntity.ok(jdbcTemplate.queryForList(
                """
                SELECT r.*, u.username,
                       COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username) AS user_name,
                       u.avatar AS user_avatar,
                       u.location AS user_location,
                       s.name AS shelter_name
                FROM reviews_review r
                LEFT JOIN accounts_customuser u ON r.user_id = u.id
                LEFT JOIN shelters_shelter s ON r.shelter_id = s.id
                """ + " " + orderClause + " LIMIT ?",
                limit));
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createReview(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        int rating = 5;
        if (body.get("rating") != null) {
            try { rating = Math.max(1, Math.min(5, Integer.parseInt(body.get("rating").toString()))); } catch (Exception ignored) {}
        }
        String comment = body.get("comment") != null ? body.get("comment").toString() : "";
        String reviewType = body.get("review_type") != null ? body.get("review_type").toString() : "platform";
        Long shelterId = parseLong(body.get("shelter_id") != null ? body.get("shelter_id") : body.get("shelter"));
        Long targetUserId = parseLong(body.get("target_user_id") != null ? body.get("target_user_id") : body.get("target_user"));
        String now = Instant.now().toString();

        jdbcTemplate.update("""
            INSERT INTO reviews_review (rating, comment, is_verified, created_at, updated_at, shelter_id, user_id, review_type, target_user_id)
            VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?)
            """, rating, comment, now, now, shelterId, principal.getId(), reviewType, targetUserId);
        Long id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        return ResponseEntity.status(HttpStatus.CREATED).body(jdbcTemplate.queryForList("SELECT * FROM reviews_review WHERE id = ?", id).get(0));
    }

    @RequestMapping(value = {"/{id}", "/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<?> updateReview(@PathVariable Long id, @RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT * FROM reviews_review WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Review not found"));
        long ownerId = ((Number) rows.get(0).get("user_id")).longValue();
        if (ownerId != principal.getId() && !"admin".equalsIgnoreCase(principal.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
        }
        String now = Instant.now().toString();
        if (body.get("comment") != null) jdbcTemplate.update("UPDATE reviews_review SET comment = ?, updated_at = ? WHERE id = ?", body.get("comment").toString(), now, id);
        if (body.get("rating") != null) {
            try {
                int r = Math.max(1, Math.min(5, Integer.parseInt(body.get("rating").toString())));
                jdbcTemplate.update("UPDATE reviews_review SET rating = ?, updated_at = ? WHERE id = ?", r, now, id);
            } catch (Exception ignored) {}
        }
        return ResponseEntity.ok(jdbcTemplate.queryForList("SELECT * FROM reviews_review WHERE id = ?", id).get(0));
    }

    @DeleteMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> deleteReview(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT user_id FROM reviews_review WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Review not found"));
        long ownerId = ((Number) rows.get(0).get("user_id")).longValue();
        if (ownerId != principal.getId() && !"admin".equalsIgnoreCase(principal.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
        }
        jdbcTemplate.update("DELETE FROM reviews_review WHERE id = ?", id);
        return ResponseEntity.noContent().build();
    }

    private Long parseLong(Object o) {
        if (o == null || o.toString().isBlank()) return null;
        try { return Long.parseLong(o.toString()); } catch (Exception e) { return null; }
    }
}

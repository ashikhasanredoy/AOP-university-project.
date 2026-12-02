package com.petplatform.controller;

import com.petplatform.entity.Appointment;
import com.petplatform.entity.DoctorProfile;
import com.petplatform.repository.AppointmentRepository;
import com.petplatform.repository.DoctorProfileRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping({"/api/veterinary", "/api/appointments", "/api/vet"})
public class VeterinaryController {

    private static final List<String> VET_BLOG_PHOTOS = List.of(
            "https://images.unsplash.com/photo-1576201836106-db1758fd1c97?w=700&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=700&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=700&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1537151625747-768eb6cf92b2?w=700&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=700&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=700&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=700&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=700&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=700&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=700&auto=format&fit=crop&q=80"
    );

    @Autowired
    private DoctorProfileRepository doctorProfileRepository;

    @Autowired
    private AppointmentRepository appointmentRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping({"/doctors", "/doctors/"})
    public ResponseEntity<?> getDoctors(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "page_size", defaultValue = "20") int pageSize) {
        int pageIdx = Math.max(0, page - 1);
        Page<DoctorProfile> result = doctorProfileRepository.findByApprovalStatus("approved", PageRequest.of(pageIdx, pageSize));
        return ResponseEntity.ok(Map.of(
                "count", result.getTotalElements(),
                "results", result.getContent()
        ));
    }

    @PostMapping({"/register", "/register/"})
    public ResponseEntity<?> registerDoctor(@RequestBody DoctorProfile profile, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) profile.setUserId(principal.getId());
        profile.setApprovalStatus("pending"); // requires admin accreditation
        profile.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(doctorProfileRepository.save(profile));
    }

    @GetMapping({"", "/"})
    public ResponseEntity<?> getAppointments(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(appointmentRepository.findByPetOwnerId(principal.getId()));
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> bookAppointment(@RequestBody Appointment appointment, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) appointment.setUserId(principal.getId());
        appointment.setStatus("scheduled");
        appointment.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(appointmentRepository.save(appointment));
    }

    /* ═══════════════════════════════════════════════════════════════
       HEALTH BLOGS SYSTEM (BVC-Verified Pet Health & Care Guides)
       ═══════════════════════════════════════════════════════════════ */

    @GetMapping({"/health-blogs", "/health-blogs/"})
    public ResponseEntity<?> getHealthBlogs(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "page_size", defaultValue = "300") int pageSize,
            @RequestParam(value = "search", required = false) String search) {

        int pageNum = Math.max(1, page);
        int limit = Math.max(1, pageSize);
        int offset = (pageNum - 1) * limit;

        String countSql = "SELECT count(*) FROM veterinary_healthblog";
        String selectSql = """
            SELECT b.id, b.title, b.slug, b.excerpt, b.content, b.featured_image, b.created_at, b.updated_at, b.author_id,
                   COALESCE(u.first_name || ' ' || u.last_name, u.username, 'Veterinary Doctor') AS author_name,
                   u.avatar AS author_avatar,
                   COALESCE(d.specialization, 'Veterinary Specialist') AS author_specialization,
                   COALESCE(d.clinic_name, '') AS clinic_name,
                   (SELECT count(*) FROM veterinary_healthblogcomment c WHERE c.blog_id = b.id) AS comments_count
            FROM veterinary_healthblog b
            LEFT JOIN accounts_customuser u ON b.author_id = u.id
            LEFT JOIN veterinary_doctorprofile d ON d.user_id = u.id
            """;

        List<Object> params = new ArrayList<>();
        if (search != null && !search.trim().isEmpty()) {
            String q = "%" + search.trim().toLowerCase() + "%";
            countSql += " WHERE lower(title) LIKE ? OR lower(content) LIKE ? OR lower(excerpt) LIKE ?";
            selectSql += " WHERE lower(b.title) LIKE ? OR lower(b.content) LIKE ? OR lower(b.excerpt) LIKE ?";
            params.add(q);
            params.add(q);
            params.add(q);
        }

        Integer total = jdbcTemplate.queryForObject(countSql, Integer.class, params.toArray());
        if (total == null) total = 0;

        selectSql += " ORDER BY b.id DESC LIMIT ? OFFSET ?";
        List<Object> selectParams = new ArrayList<>(params);
        selectParams.add(limit);
        selectParams.add(offset);

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(selectSql, selectParams.toArray());
        List<Map<String, Object>> formatted = new ArrayList<>();

        for (Map<String, Object> row : rows) {
            Map<String, Object> item = new HashMap<>(row);
            long id = ((Number) item.get("id")).longValue();
            item.put("author", item.get("author_id"));
            item.put("featured_image", formatBlogImage(item.get("featured_image"), id));
            item.put("author_avatar", formatAuthorAvatar(item.get("author_avatar"), (String) item.get("author_name")));
            formatted.add(item);
        }

        return ResponseEntity.ok(Map.of(
                "count", total,
                "results", formatted
        ));
    }

    @GetMapping({"/health-blogs/{slug}", "/health-blogs/{slug}/"})
    public ResponseEntity<?> getHealthBlogBySlug(@PathVariable("slug") String slug) {
        String sql = """
            SELECT b.id, b.title, b.slug, b.excerpt, b.content, b.featured_image, b.created_at, b.updated_at, b.author_id,
                   COALESCE(u.first_name || ' ' || u.last_name, u.username, 'Veterinary Doctor') AS author_name,
                   u.avatar AS author_avatar,
                   COALESCE(d.specialization, 'Veterinary Specialist') AS author_specialization,
                   COALESCE(d.clinic_name, '') AS clinic_name,
                   (SELECT count(*) FROM veterinary_healthblogcomment c WHERE c.blog_id = b.id) AS comments_count
            FROM veterinary_healthblog b
            LEFT JOIN accounts_customuser u ON b.author_id = u.id
            LEFT JOIN veterinary_doctorprofile d ON d.user_id = u.id
            WHERE b.slug = ? OR b.id = ?
            LIMIT 1
            """;

        Long numId = null;
        try { numId = Long.parseLong(slug); } catch (Exception ignored) {}

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql, slug, numId != null ? numId : -1);
        if (rows.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Blog article not found"));
        }

        Map<String, Object> item = new HashMap<>(rows.get(0));
        long id = ((Number) item.get("id")).longValue();
        item.put("author", item.get("author_id"));
        item.put("featured_image", formatBlogImage(item.get("featured_image"), id));
        item.put("author_avatar", formatAuthorAvatar(item.get("author_avatar"), (String) item.get("author_name")));
        return ResponseEntity.ok(item);
    }

    @GetMapping({"/health-blogs/{slug}/comments", "/health-blogs/{slug}/comments/"})
    public ResponseEntity<?> getHealthBlogComments(@PathVariable("slug") String slug) {
        Long blogId = resolveBlogId(slug);
        if (blogId == null) {
            return ResponseEntity.ok(Collections.emptyList());
        }

        String sql = """
            SELECT c.id, c.content, c.created_at, c.updated_at, c.blog_id, c.user_id,
                   COALESCE(u.first_name || ' ' || u.last_name, u.username, 'Pet Parent') AS user_name,
                   u.avatar AS user_avatar
            FROM veterinary_healthblogcomment c
            LEFT JOIN accounts_customuser u ON c.user_id = u.id
            WHERE c.blog_id = ?
            ORDER BY c.id DESC
            """;

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql, blogId);
        List<Map<String, Object>> formatted = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            Map<String, Object> c = new HashMap<>(r);
            c.put("user", c.get("user_id"));
            c.put("user_avatar", formatAuthorAvatar(c.get("user_avatar"), (String) c.get("user_name")));
            formatted.add(c);
        }
        return ResponseEntity.ok(formatted);
    }

    @PostMapping({"/health-blogs/{slug}/comments", "/health-blogs/{slug}/comments/"})
    public ResponseEntity<?> addHealthBlogComment(
            @PathVariable("slug") String slug,
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {

        Long blogId = resolveBlogId(slug);
        if (blogId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid blog article"));
        }

        String content = body != null && body.get("content") != null ? body.get("content").toString().trim() : "";
        if (content.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Comment content cannot be empty"));
        }

        Long userId = principal != null ? principal.getId() : 33L; // fallback to admin user if test session
        String now = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));

        jdbcTemplate.update("""
            INSERT INTO veterinary_healthblogcomment (content, created_at, updated_at, blog_id, user_id)
            VALUES (?, ?, ?, ?, ?)
            """, content, now, now, blogId, userId);

        Long commentId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);

        String userSql = "SELECT COALESCE(first_name || ' ' || last_name, username, 'Pet Parent') AS user_name, avatar FROM accounts_customuser WHERE id = ?";
        List<Map<String, Object>> userRows = jdbcTemplate.queryForList(userSql, userId);
        String userName = !userRows.isEmpty() ? (String) userRows.get(0).get("user_name") : "Pet Parent";
        String userAvatar = !userRows.isEmpty() ? (String) userRows.get(0).get("avatar") : null;

        Map<String, Object> result = new HashMap<>();
        result.put("id", commentId);
        result.put("content", content);
        result.put("created_at", now);
        result.put("updated_at", now);
        result.put("blog_id", blogId);
        result.put("user_id", userId);
        result.put("user", userId);
        result.put("user_name", userName);
        result.put("user_avatar", formatAuthorAvatar(userAvatar, userName));

        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PostMapping({"/health-blogs", "/health-blogs/"})
    public ResponseEntity<?> createHealthBlog(
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "excerpt", required = false) String excerpt,
            @RequestParam(value = "content", required = false) String content,
            @RequestParam(value = "image", required = false) MultipartFile image,
            @RequestBody(required = false) Map<String, Object> jsonBody,
            @AuthenticationPrincipal UserPrincipal principal) {

        if (jsonBody != null) {
            if (title == null && jsonBody.get("title") != null) title = jsonBody.get("title").toString();
            if (excerpt == null && jsonBody.get("excerpt") != null) excerpt = jsonBody.get("excerpt").toString();
            if (content == null && jsonBody.get("content") != null) content = jsonBody.get("content").toString();
        }

        if (title == null || title.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Article title is required"));
        }

        String slug = title.trim().toLowerCase()
                .replaceAll("[^a-z0-9\\s-]", "")
                .replaceAll("\\s+", "-")
                .replaceAll("-+", "-");
        if (slug.length() > 80) slug = slug.substring(0, 80);
        slug += "-" + System.currentTimeMillis() % 10000;

        String imgUrl = null;
        if (image != null && !image.isEmpty()) {
            try {
                String ext = "jpg";
                String orig = image.getOriginalFilename();
                if (orig != null && orig.contains(".")) {
                    ext = orig.substring(orig.lastIndexOf('.') + 1).toLowerCase();
                }
                String filename = "blog_" + System.currentTimeMillis() + "." + ext;
                Path d1 = Path.of("uploads/health_blogs");
                Path d2 = Path.of("../uploads/health_blogs");
                Files.createDirectories(d1);
                try { Files.createDirectories(d2); } catch (Exception ignored) {}
                Files.write(d1.resolve(filename), image.getBytes());
                try { Files.write(d2.resolve(filename), image.getBytes()); } catch (Exception ignored) {}
                imgUrl = "/media/health_blogs/" + filename;
            } catch (Exception ignored) {}
        }

        Long authorId = principal != null ? principal.getId() : 30L;
        String now = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));

        jdbcTemplate.update("""
            INSERT INTO veterinary_healthblog (title, slug, excerpt, content, featured_image, created_at, updated_at, author_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, title, slug, excerpt != null ? excerpt : "", content != null ? content : "", imgUrl != null ? imgUrl : "", now, now, authorId);

        Long newId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "ok", true,
                "id", newId,
                "slug", slug,
                "title", title,
                "message", "Health blog created successfully"
        ));
    }

    @RequestMapping(value = {"/health-blogs/{slug}", "/health-blogs/{slug}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<?> updateHealthBlog(
            @PathVariable("slug") String slug,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "excerpt", required = false) String excerpt,
            @RequestParam(value = "content", required = false) String content,
            @RequestParam(value = "image", required = false) MultipartFile image,
            @RequestBody(required = false) Map<String, Object> jsonBody) {

        Long blogId = resolveBlogId(slug);
        if (blogId == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Blog article not found"));
        }

        if (jsonBody != null) {
            if (title == null && jsonBody.get("title") != null) title = jsonBody.get("title").toString();
            if (excerpt == null && jsonBody.get("excerpt") != null) excerpt = jsonBody.get("excerpt").toString();
            if (content == null && jsonBody.get("content") != null) content = jsonBody.get("content").toString();
        }

        String now = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
        if (title != null) jdbcTemplate.update("UPDATE veterinary_healthblog SET title = ?, updated_at = ? WHERE id = ?", title, now, blogId);
        if (excerpt != null) jdbcTemplate.update("UPDATE veterinary_healthblog SET excerpt = ?, updated_at = ? WHERE id = ?", excerpt, now, blogId);
        if (content != null) jdbcTemplate.update("UPDATE veterinary_healthblog SET content = ?, updated_at = ? WHERE id = ?", content, now, blogId);

        if (image != null && !image.isEmpty()) {
            try {
                String ext = "jpg";
                String orig = image.getOriginalFilename();
                if (orig != null && orig.contains(".")) {
                    ext = orig.substring(orig.lastIndexOf('.') + 1).toLowerCase();
                }
                String filename = "blog_" + blogId + "_" + System.currentTimeMillis() + "." + ext;
                Path d1 = Path.of("uploads/health_blogs");
                Path d2 = Path.of("../uploads/health_blogs");
                Files.createDirectories(d1);
                try { Files.createDirectories(d2); } catch (Exception ignored) {}
                Files.write(d1.resolve(filename), image.getBytes());
                try { Files.write(d2.resolve(filename), image.getBytes()); } catch (Exception ignored) {}
                String imgUrl = "/media/health_blogs/" + filename;
                jdbcTemplate.update("UPDATE veterinary_healthblog SET featured_image = ?, updated_at = ? WHERE id = ?", imgUrl, now, blogId);
            } catch (Exception ignored) {}
        }

        return ResponseEntity.ok(Map.of("ok", true, "success", true, "message", "Health blog updated successfully"));
    }

    @DeleteMapping({"/health-blogs/{slug}", "/health-blogs/{slug}/"})
    public ResponseEntity<?> deleteHealthBlog(@PathVariable("slug") String slug) {
        Long blogId = resolveBlogId(slug);
        if (blogId == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Blog article not found"));
        }
        jdbcTemplate.update("DELETE FROM veterinary_healthblogcomment WHERE blog_id = ?", blogId);
        jdbcTemplate.update("DELETE FROM veterinary_healthblog WHERE id = ?", blogId);
        return ResponseEntity.ok(Map.of("ok", true, "success", true, "message", "Blog article deleted successfully"));
    }

    private Long resolveBlogId(String slugOrId) {
        if (slugOrId == null || slugOrId.trim().isEmpty()) return null;
        try {
            Long directId = Long.parseLong(slugOrId);
            Integer exists = jdbcTemplate.queryForObject("SELECT count(*) FROM veterinary_healthblog WHERE id = ?", Integer.class, directId);
            if (exists != null && exists > 0) return directId;
        } catch (Exception ignored) {}

        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT id FROM veterinary_healthblog WHERE slug = ? LIMIT 1", slugOrId);
        if (!rows.isEmpty()) {
            return ((Number) rows.get(0).get("id")).longValue();
        }
        return null;
    }

    private String formatBlogImage(Object rawImg, long id) {
        if (rawImg == null) {
            return VET_BLOG_PHOTOS.get((int) (Math.abs(id) % VET_BLOG_PHOTOS.size()));
        }
        String s = rawImg.toString().trim();
        if (s.isEmpty()) {
            return VET_BLOG_PHOTOS.get((int) (Math.abs(id) % VET_BLOG_PHOTOS.size()));
        }
        if (s.startsWith("http://") || s.startsWith("https://")) {
            return s;
        }
        Path p1 = Path.of("uploads", s);
        Path p2 = Path.of("../uploads", s);
        if (Files.exists(p1) || Files.exists(p2)) {
            return "/media/" + (s.startsWith("/") ? s.substring(1) : s);
        }
        return VET_BLOG_PHOTOS.get((int) (Math.abs(id) % VET_BLOG_PHOTOS.size()));
    }

    private String formatAuthorAvatar(Object rawAvatar, String name) {
        if (rawAvatar != null) {
            String s = rawAvatar.toString().trim();
            if (s.startsWith("http://") || s.startsWith("https://")) {
                return s;
            }
            if (!s.isEmpty()) {
                Path p1 = Path.of("uploads", s);
                Path p2 = Path.of("../uploads", s);
                if (Files.exists(p1) || Files.exists(p2)) {
                    return "/media/" + (s.startsWith("/") ? s.substring(1) : s);
                }
            }
        }
        String encodedName = name != null ? name.replace(" ", "+") : "Doctor";
        return "https://ui-avatars.com/api/?name=" + encodedName + "&background=ea580c&color=ffffff&bold=true";
    }
}

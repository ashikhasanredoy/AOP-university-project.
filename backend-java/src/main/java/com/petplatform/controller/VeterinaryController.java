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
            @RequestParam(value = "page_size", defaultValue = "20") int pageSize,
            @RequestParam(value = "is_online", required = false) String isOnline) {
        int pageNum = Math.max(1, page);
        int limit = Math.max(1, pageSize);
        int offset = (pageNum - 1) * limit;

        Integer total = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM veterinary_doctorprofile WHERE approval_status = 'approved'",
                Integer.class);
        if (total == null) total = 0;

        String sql = """
            SELECT d.id, d.user_id, d.bvc_number, d.bvc_type, d.division_code, d.is_bvc_verified,
                   d.approval_status, d.specialization, d.years_experience, d.consultation_fee,
                   d.emergency_fee, d.clinic_name, d.clinic_address, d.created_at,
                   u.username, u.email, u.first_name, u.last_name, u.avatar,
                   COALESCE(NULLIF(TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')), ''), u.username, 'Dr. ' || d.id) AS full_name
            FROM veterinary_doctorprofile d
            LEFT JOIN accounts_customuser u ON d.user_id = u.id
            WHERE d.approval_status = 'approved'
            ORDER BY d.id ASC
            LIMIT ? OFFSET ?
            """;

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql, limit, offset);
        List<Map<String, Object>> results = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            Map<String, Object> item = new HashMap<>(row);
            String fullName = row.get("full_name") != null ? row.get("full_name").toString().trim() : "Veterinary Doctor";
            if (!fullName.toLowerCase().startsWith("dr.")) {
                fullName = "Dr. " + fullName;
            }
            item.put("full_name", fullName);
            item.put("avatar", formatAuthorAvatar(row.get("avatar"), fullName));
            item.put("is_online", true);
            item.put("rating_stats", Map.of("average", 4.8, "count", 12));
            results.add(item);
        }

        return ResponseEntity.ok(Map.of(
                "count", total,
                "results", results
        ));
    }

    @PostMapping(value = {"/emergencies", "/emergencies/"}, consumes = {"multipart/form-data"})
    public ResponseEntity<?> createEmergencyMultipart(
            @RequestParam(value = "forced_doctor_id", required = false) Long forcedDoctorId,
            @RequestParam(value = "doctor_id", required = false) Long doctorIdParam,
            @RequestParam(value = "message", required = false) String message,
            @RequestParam(value = "pet_name", required = false) String petName,
            @RequestParam(value = "latitude", required = false) Double latitude,
            @RequestParam(value = "longitude", required = false) Double longitude,
            @RequestParam(value = "images", required = false) List<MultipartFile> images,
            @AuthenticationPrincipal UserPrincipal principal) {
        return handleCreateEmergency(
                forcedDoctorId != null ? forcedDoctorId : doctorIdParam,
                message, petName, latitude, longitude, images, principal);
    }

    @PostMapping(value = {"/emergencies", "/emergencies/"}, consumes = {"application/json"})
    public ResponseEntity<?> createEmergencyJson(
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        Long doctorId = null;
        String message = "";
        String petName = "";
        Double latitude = null;
        Double longitude = null;
        if (body != null) {
            Object dObj = body.get("forced_doctor_id") != null ? body.get("forced_doctor_id") : body.get("doctor_id");
            if (dObj != null && !dObj.toString().isBlank()) {
                try { doctorId = Long.parseLong(dObj.toString()); } catch (Exception ignored) {}
            }
            if (body.get("message") != null) message = body.get("message").toString();
            if (body.get("pet_name") != null) petName = body.get("pet_name").toString();
            if (body.get("latitude") != null) try { latitude = Double.parseDouble(body.get("latitude").toString()); } catch (Exception ignored) {}
            if (body.get("longitude") != null) try { longitude = Double.parseDouble(body.get("longitude").toString()); } catch (Exception ignored) {}
        }
        return handleCreateEmergency(doctorId, message, petName, latitude, longitude, null, principal);
    }

    private ResponseEntity<?> handleCreateEmergency(
            Long doctorUserId,
            String message,
            String petName,
            Double latitude,
            Double longitude,
            List<MultipartFile> images,
            UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }

        Long resolvedDoctorUserId = doctorUserId;
        double fee = 0.0;
        if (resolvedDoctorUserId != null) {
            List<Map<String, Object>> docRows = jdbcTemplate.queryForList(
                    "SELECT user_id, emergency_fee FROM veterinary_doctorprofile WHERE user_id = ? OR id = ? LIMIT 1",
                    resolvedDoctorUserId, resolvedDoctorUserId);
            if (!docRows.isEmpty()) {
                resolvedDoctorUserId = ((Number) docRows.get(0).get("user_id")).longValue();
                Object f = docRows.get(0).get("emergency_fee");
                if (f instanceof Number) fee = ((Number) f).doubleValue();
            }
        } else {
            List<Map<String, Object>> anyDoc = jdbcTemplate.queryForList(
                    "SELECT user_id, emergency_fee FROM veterinary_doctorprofile WHERE approval_status = 'approved' ORDER BY id ASC LIMIT 1");
            if (!anyDoc.isEmpty()) {
                resolvedDoctorUserId = ((Number) anyDoc.get(0).get("user_id")).longValue();
                Object f = anyDoc.get(0).get("emergency_fee");
                if (f instanceof Number) fee = ((Number) f).doubleValue();
            }
        }

        String now = Instant.now().toString();
        jdbcTemplate.update("""
            INSERT INTO veterinary_emergencyrequest
            (latitude, longitude, distance_km, status, created_at, updated_at, doctor_id, patient_id, message, amount, payment_status, pet_name)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            latitude,
            longitude,
            0.0,
            "active",
            now,
            now,
            resolvedDoctorUserId,
            principal.getId(),
            message != null ? message : "",
            fee,
            "pending",
            petName != null ? petName : ""
        );

        Long emergencyId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);

        List<String> savedImages = new ArrayList<>();
        if (images != null && !images.isEmpty() && emergencyId != null) {
            for (MultipartFile img : images) {
                if (img == null || img.isEmpty()) continue;
                try {
                    String ext = "jpg";
                    String orig = img.getOriginalFilename();
                    if (orig != null && orig.contains(".")) {
                        ext = orig.substring(orig.lastIndexOf('.') + 1).toLowerCase();
                    }
                    String filename = "emg_" + emergencyId + "_" + System.currentTimeMillis() + "_" + savedImages.size() + "." + ext;
                    Path d1 = Path.of("uploads/emergencies");
                    Path d2 = Path.of("../uploads/emergencies");
                    Files.createDirectories(d1);
                    try { Files.createDirectories(d2); } catch (Exception ignored) {}
                    byte[] bytes = img.getBytes();
                    Files.write(d1.resolve(filename), bytes);
                    try { Files.write(d2.resolve(filename), bytes); } catch (Exception ignored) {}
                    String url = "/uploads/emergencies/" + filename;
                    jdbcTemplate.update(
                            "INSERT INTO veterinary_emergencyimage (image, created_at, emergency_id) VALUES (?, ?, ?)",
                            url, now, emergencyId);
                    savedImages.add(url);
                } catch (Exception ignored) {}
            }
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("id", emergencyId);
        resp.put("doctor_id", resolvedDoctorUserId);
        resp.put("patient_id", principal.getId());
        resp.put("message", message != null ? message : "");
        resp.put("status", "active");
        resp.put("amount", fee);
        resp.put("payment_status", "pending");
        resp.put("images", savedImages);
        resp.put("created_at", now);
        return ResponseEntity.status(HttpStatus.CREATED).body(resp);
    }

    @GetMapping({"/emergencies/my_requests", "/emergencies/my_requests/"})
    public ResponseEntity<?> getMyEmergencyRequests(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        String sql = """
            SELECT e.*,
                   COALESCE(NULLIF(TRIM(COALESCE(d.first_name, '') || ' ' || COALESCE(d.last_name, '')), ''), d.username, 'Veterinary Doctor') AS doctor_name,
                   COALESCE(NULLIF(TRIM(COALESCE(p.first_name, '') || ' ' || COALESCE(p.last_name, '')), ''), p.username, 'Pet Owner') AS patient_name
            FROM veterinary_emergencyrequest e
            LEFT JOIN accounts_customuser d ON e.doctor_id = d.id
            LEFT JOIN accounts_customuser p ON e.patient_id = p.id
            WHERE e.patient_id = ? OR e.doctor_id = ?
            ORDER BY e.id DESC
            """;
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql, principal.getId(), principal.getId());
        return ResponseEntity.ok(rows);
    }

    @GetMapping({"/emergencies/{id}", "/emergencies/{id}/"})
    public ResponseEntity<?> getEmergencyDetails(@PathVariable("id") Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM veterinary_emergencyrequest WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Emergency request not found"));
        Map<String, Object> item = new HashMap<>(rows.get(0));
        List<Map<String, Object>> imgs = jdbcTemplate.queryForList(
                "SELECT id, image, created_at FROM veterinary_emergencyimage WHERE emergency_id = ?", id);
        item.put("images", imgs);
        return ResponseEntity.ok(item);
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

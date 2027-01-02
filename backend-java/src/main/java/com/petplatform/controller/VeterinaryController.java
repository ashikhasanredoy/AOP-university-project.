package com.petplatform.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.petplatform.entity.Appointment;
import com.petplatform.entity.DoctorProfile;
import com.petplatform.repository.AppointmentRepository;
import com.petplatform.repository.DoctorProfileRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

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

    @Autowired
    private com.petplatform.service.NotificationService notificationService;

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

    @GetMapping({"/emergencies/my_requests", "/emergencies/my_requests/", "/emergencies/my_emergencies", "/emergencies/my_emergencies/"})
    public ResponseEntity<?> getMyEmergencyRequests(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        String sql = """
            SELECT e.*,
                   COALESCE(NULLIF(TRIM(COALESCE(d.first_name, '') || ' ' || COALESCE(d.last_name, '')), ''), d.username, 'Veterinary Doctor') AS doctor_name,
                   d.avatar AS doctor_avatar, d.email AS doctor_email, d.phone AS doctor_phone,
                   dp.specialization AS doctor_specialization, dp.bvc_number AS doctor_bvc, dp.clinic_name AS doctor_clinic,
                   COALESCE(NULLIF(TRIM(COALESCE(p.first_name, '') || ' ' || COALESCE(p.last_name, '')), ''), p.username, 'Pet Owner') AS patient_name,
                   p.avatar AS patient_avatar, p.email AS patient_email, p.phone AS patient_phone
            FROM veterinary_emergencyrequest e
            LEFT JOIN accounts_customuser d ON e.doctor_id = d.id
            LEFT JOIN veterinary_doctorprofile dp ON dp.user_id = d.id
            LEFT JOIN accounts_customuser p ON e.patient_id = p.id
            WHERE e.patient_id = ? OR e.doctor_id = ? OR (? = 'doctor' AND e.doctor_id IS NULL AND lower(e.status) = 'pending')
            ORDER BY e.id DESC
            """;
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql, principal.getId(), principal.getId(),
                principal.getRole() != null ? principal.getRole().toLowerCase() : "");
        return ResponseEntity.ok(enrichEmergencies(rows));
    }

    @GetMapping({"/emergencies/active_consultations", "/emergencies/active_consultations/"})
    public ResponseEntity<?> getActiveConsultations(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT e.*,
                   COALESCE(NULLIF(TRIM(COALESCE(d.first_name, '') || ' ' || COALESCE(d.last_name, '')), ''), d.username, 'Veterinary Doctor') AS doctor_name,
                   d.avatar AS doctor_avatar, d.email AS doctor_email, d.phone AS doctor_phone,
                   dp.specialization AS doctor_specialization, dp.bvc_number AS doctor_bvc, dp.clinic_name AS doctor_clinic,
                   COALESCE(NULLIF(TRIM(COALESCE(p.first_name, '') || ' ' || COALESCE(p.last_name, '')), ''), p.username, 'Pet Owner') AS patient_name,
                   p.avatar AS patient_avatar, p.email AS patient_email, p.phone AS patient_phone
            FROM veterinary_emergencyrequest e
            LEFT JOIN accounts_customuser d ON e.doctor_id = d.id
            LEFT JOIN veterinary_doctorprofile dp ON dp.user_id = d.id
            LEFT JOIN accounts_customuser p ON e.patient_id = p.id
            WHERE (e.doctor_id = ? OR e.patient_id = ?) AND lower(e.status) IN ('accepted', 'approved', 'in_progress', 'ongoing', 'active')
            ORDER BY e.id DESC
            """, principal.getId(), principal.getId());
        return ResponseEntity.ok(enrichEmergencies(rows));
    }

    private List<Map<String, Object>> enrichEmergencies(List<Map<String, Object>> rows) {
        for (Map<String, Object> r : rows) {
            if (r.get("doctor_id") != null) {
                Map<String, Object> dd = new LinkedHashMap<>();
                dd.put("id", r.get("doctor_id"));
                dd.put("full_name", r.getOrDefault("doctor_name", "Veterinary Doctor"));
                dd.put("email", r.get("doctor_email"));
                dd.put("phone", r.get("doctor_phone"));
                dd.put("avatar", r.get("doctor_avatar"));
                dd.put("specialization", r.get("doctor_specialization") != null ? r.get("doctor_specialization") : "General Veterinary");
                dd.put("bvc_number", r.get("doctor_bvc"));
                dd.put("clinic_name", r.get("doctor_clinic"));
                r.put("doctor_details", dd);
            }
            if (r.get("patient_id") != null) {
                Map<String, Object> pd = new LinkedHashMap<>();
                pd.put("id", r.get("patient_id"));
                pd.put("full_name", r.getOrDefault("patient_name", "Pet Owner"));
                pd.put("email", r.get("patient_email"));
                pd.put("phone", r.get("patient_phone"));
                pd.put("avatar", r.get("patient_avatar"));
                r.put("patient_details", pd);
            }
        }
        return rows;
    }

    @PostMapping({"/emergencies/{id}/approve", "/emergencies/{id}/approve/", "/emergencies/{id}/accept", "/emergencies/{id}/accept/"})
    public ResponseEntity<?> approveEmergency(@PathVariable("id") Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        int updated = jdbcTemplate.update(
                "UPDATE veterinary_emergencyrequest SET status = 'accepted', doctor_id = COALESCE(doctor_id, ?), updated_at = ? WHERE id = ?",
                principal.getId(), Instant.now().toString(), id);
        if (updated == 0) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Emergency request not found"));
        Map<String, Object> em = jdbcTemplate.queryForList("SELECT * FROM veterinary_emergencyrequest WHERE id = ?", id).get(0);
        if (em.get("patient_id") instanceof Number pid) {
            notificationService.notifyUser(
                    pid.longValue(), "emergency", "Emergency Consultation Accepted",
                    "A veterinarian has accepted your emergency consultation request.",
                    id, "emergency", "/dashboard");
        }
        return ResponseEntity.ok(em);
    }

    @DeleteMapping({"/emergencies/{id}", "/emergencies/{id}/", "/emergency/{id}", "/emergency/{id}/"})
    public ResponseEntity<?> deleteEmergency(@PathVariable("id") Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT patient_id, doctor_id FROM veterinary_emergencyrequest WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Emergency request not found"));
        long patId = rows.get(0).get("patient_id") instanceof Number n ? n.longValue() : -1L;
        long docId = rows.get(0).get("doctor_id") instanceof Number n ? n.longValue() : -1L;
        if (patId != principal.getId() && docId != principal.getId() && !"admin".equalsIgnoreCase(principal.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
        }
        jdbcTemplate.update("DELETE FROM veterinary_emergencyimage WHERE emergency_id = ?", id);
        jdbcTemplate.update("DELETE FROM veterinary_emergencyrequest WHERE id = ?", id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping({"/pet-owners/list", "/pet-owners/list/", "/pet-owners", "/pet-owners/"})
    public ResponseEntity<?> getPetOwnersList(
            @RequestParam(value = "q", required = false) String q,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows;
        if (q != null && !q.trim().isEmpty()) {
            String like = "%" + q.trim().toLowerCase() + "%";
            rows = jdbcTemplate.queryForList("""
                SELECT id, username, email, phone, role, avatar,
                       COALESCE(NULLIF(TRIM(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')), ''), username, email) AS full_name
                FROM accounts_customuser
                WHERE lower(COALESCE(email,'')) LIKE ?
                   OR lower(COALESCE(username,'')) LIKE ?
                   OR lower(COALESCE(first_name,'')) LIKE ?
                   OR lower(COALESCE(last_name,'')) LIKE ?
                ORDER BY CASE WHEN lower(role) = 'owner' THEN 0 ELSE 1 END, id DESC
                LIMIT 200
                """, like, like, like, like);
        } else {
            rows = jdbcTemplate.queryForList("""
                SELECT id, username, email, phone, role, avatar,
                       COALESCE(NULLIF(TRIM(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')), ''), username, email) AS full_name
                FROM accounts_customuser
                WHERE lower(COALESCE(role, 'owner')) != 'admin'
                ORDER BY CASE WHEN lower(role) = 'owner' THEN 0 ELSE 1 END, id DESC
                LIMIT 500
                """);
        }
        return ResponseEntity.ok(rows);
    }

    @GetMapping({"/patients", "/patients/"})
    public ResponseEntity<?> getDoctorPatients(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT DISTINCT u.id, u.username, u.email, u.phone, u.avatar, u.location,
                   COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'Pet Owner') AS full_name,
                   (SELECT COUNT(*) FROM appointments_appointment a WHERE a.pet_owner_id = u.id AND a.doctor_id = ?) AS appointment_count
            FROM accounts_customuser u
            WHERE u.id IN (
                SELECT pet_owner_id FROM appointments_appointment WHERE doctor_id = ?
                UNION
                SELECT patient_id FROM veterinary_emergencyrequest WHERE doctor_id = ?
                UNION
                SELECT owner_id FROM veterinary_prescription WHERE doctor_id = ?
            )
            ORDER BY u.id DESC
            """, principal.getId(), principal.getId(), principal.getId(), principal.getId());
        return ResponseEntity.ok(rows);
    }

    // ── Prescriptions CRUD (Doctor create/update, Owner/Doctor view & delete) ──

    @GetMapping({"/prescriptions", "/prescriptions/"})
    public ResponseEntity<?> getPrescriptions(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT pr.*,
                   COALESCE(NULLIF(TRIM(COALESCE(d.first_name,'') || ' ' || COALESCE(d.last_name,'')), ''), d.username, 'Doctor') AS doctor_name,
                   d.email AS doctor_email, d.phone AS doctor_phone,
                   dp.bvc_number AS doctor_bvc, dp.specialization AS doctor_specialization,
                   COALESCE(NULLIF(TRIM(COALESCE(o.first_name,'') || ' ' || COALESCE(o.last_name,'')), ''), o.username, 'Pet Owner') AS owner_name,
                   o.email AS owner_email, o.phone AS owner_phone
            FROM veterinary_prescription pr
            LEFT JOIN accounts_customuser d ON pr.doctor_id = d.id
            LEFT JOIN veterinary_doctorprofile dp ON dp.user_id = d.id
            LEFT JOIN accounts_customuser o ON pr.owner_id = o.id
            WHERE pr.owner_id = ? OR pr.doctor_id = ? OR ? = 'admin'
            ORDER BY pr.id DESC
            """, principal.getId(), principal.getId(), principal.getRole() != null ? principal.getRole().toLowerCase() : "");
        ObjectMapper mapper = new ObjectMapper();
        for (Map<String, Object> r : rows) {
            Object rawMeds = r.get("medicines");
            if (rawMeds instanceof String s) {
                String trimmed = s.trim();
                if (trimmed.startsWith("[")) {
                    try {
                        r.put("medicines", mapper.readValue(trimmed, List.class));
                    } catch (Exception e) {
                        r.put("medicines", List.of());
                    }
                } else if (!trimmed.isEmpty()) {
                    r.put("medicines", List.of(Map.of("name", trimmed, "dosage", "", "frequency", "", "duration", "")));
                } else {
                    r.put("medicines", List.of());
                }
            } else if (rawMeds == null) {
                r.put("medicines", List.of());
            }
            Map<String, Object> dd = new LinkedHashMap<>();
            dd.put("id", r.get("doctor_id"));
            dd.put("full_name", r.getOrDefault("doctor_name", "Doctor"));
            dd.put("email", r.getOrDefault("doctor_email", ""));
            dd.put("phone", r.getOrDefault("doctor_phone", ""));
            dd.put("bvc_number", r.getOrDefault("doctor_bvc", ""));
            dd.put("specialization", r.getOrDefault("doctor_specialization", "Veterinary Surgeon"));
            r.put("doctor_details", dd);

            Map<String, Object> od = new LinkedHashMap<>();
            od.put("id", r.get("owner_id"));
            od.put("full_name", r.getOrDefault("owner_name", "Pet Owner"));
            od.put("email", r.getOrDefault("owner_email", ""));
            od.put("phone", r.getOrDefault("owner_phone", ""));
            r.put("owner_details", od);
        }
        return ResponseEntity.ok(rows);
    }

    @PostMapping(value = {"/prescriptions", "/prescriptions/"}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> createPrescriptionJson(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        return handleCreatePrescription(body, null, principal);
    }

    @PostMapping(value = {"/prescriptions", "/prescriptions/"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> createPrescriptionMultipart(MultipartHttpServletRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        Map<String, Object> body = new HashMap<>();
        req.getParameterMap().forEach((k, v) -> {
            if (v != null && v.length > 0) body.put(k, v[0]);
        });
        return handleCreatePrescription(body, req.getFile("report_image"), principal);
    }

    private ResponseEntity<?> handleCreatePrescription(Map<String, Object> body, MultipartFile reportImg, UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        Long ownerId = longVal(body, "owner", "owner_id");
        if (ownerId == null) ownerId = longVal(body, "patient", "patient_id");
        if (ownerId == null) ownerId = principal.getId();
        String petName = str(body, "pet_name", "petName", "Pet");
        String petType = str(body, "pet_type", "species", "dog");
        String diagnosis = str(body, "diagnosis", "notes", "");
        String medicines = str(body, "medicines", "medications", "");
        String advice = str(body, "advice", "instructions", "");
        String foodAdvice = str(body, "food_advice", "diet", "");
        String rxId = "RX-" + (100000 + (System.currentTimeMillis() % 900000));
        String reportPath = null;
        if (reportImg != null && !reportImg.isEmpty()) {
            try {
                Path dir = Path.of("uploads/prescriptions");
                Files.createDirectories(dir);
                String orig = reportImg.getOriginalFilename();
                String ext = (orig != null && orig.contains(".")) ? orig.substring(orig.lastIndexOf(".")) : ".jpg";
                String fname = "rx_" + System.currentTimeMillis() + ext;
                Files.write(dir.resolve(fname), reportImg.getBytes());
                reportPath = "/uploads/prescriptions/" + fname;
            } catch (Exception ignored) {}
        }
        String now = Instant.now().toString();
        jdbcTemplate.update("""
            INSERT INTO veterinary_prescription
            (pet_name, pet_type, diagnosis, medicines, advice, food_advice, report_image, prescription_id, created_at, updated_at, doctor_id, owner_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, petName, petType, diagnosis, medicines, advice, foodAdvice, reportPath, rxId, now, now, principal.getId(), ownerId);
        Long id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        notificationService.notifyUser(
                ownerId, "prescription", "New Prescription (" + rxId + ")",
                "A new prescription has been issued for " + petName + ".",
                id, "prescription", "/dashboard");
        return ResponseEntity.status(HttpStatus.CREATED).body(
                jdbcTemplate.queryForList("SELECT * FROM veterinary_prescription WHERE id = ?", id).get(0));
    }

    @RequestMapping(value = {"/prescriptions/{id}", "/prescriptions/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<?> updatePrescription(@PathVariable("id") Long id, @RequestBody(required = false) Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        if (body == null) body = Map.of();
        String now = Instant.now().toString();
        if (body.get("diagnosis") != null) jdbcTemplate.update("UPDATE veterinary_prescription SET diagnosis = ?, updated_at = ? WHERE id = ?", body.get("diagnosis").toString(), now, id);
        if (body.get("medicines") != null) jdbcTemplate.update("UPDATE veterinary_prescription SET medicines = ?, updated_at = ? WHERE id = ?", body.get("medicines").toString(), now, id);
        if (body.get("advice") != null) jdbcTemplate.update("UPDATE veterinary_prescription SET advice = ?, updated_at = ? WHERE id = ?", body.get("advice").toString(), now, id);
        if (body.get("food_advice") != null) jdbcTemplate.update("UPDATE veterinary_prescription SET food_advice = ?, updated_at = ? WHERE id = ?", body.get("food_advice").toString(), now, id);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT * FROM veterinary_prescription WHERE id = ?", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Prescription not found"));
        return ResponseEntity.ok(rows.get(0));
    }

    @DeleteMapping({"/prescriptions/{id}", "/prescriptions/{id}/"})
    public ResponseEntity<?> deletePrescription(@PathVariable("id") Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        jdbcTemplate.update("DELETE FROM veterinary_prescription WHERE id = ?", id);
        return ResponseEntity.noContent().build();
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
    public ResponseEntity<?> registerDoctor(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        String bvcNumber = str(body, "bvc_number", "bvcNumber", "BVC-" + principal.getId());
        String bvcType = str(body, "bvc_type", "bvcType", "REG");
        String divisionCode = str(body, "division_code", "divisionCode", "DHK");
        String specialization = str(body, "specialization", "specialization", "general");
        String clinicName = str(body, "clinic_name", "clinicName", "");
        String clinicAddress = str(body, "clinic_address", "clinicAddress", "");
        int yearsExp = intVal(body, "years_experience", "yearsExperience", 1);
        double consultFee = dblVal(body, "consultation_fee", "consultationFee", 500.0);
        double emergFee = dblVal(body, "emergency_fee", "emergencyFee", 1000.0);
        String now = Instant.now().toString();

        List<Map<String, Object>> existing = jdbcTemplate.queryForList(
                "SELECT id FROM veterinary_doctorprofile WHERE user_id = ? LIMIT 1", principal.getId());
        Long id;
        if (!existing.isEmpty()) {
            id = ((Number) existing.get(0).get("id")).longValue();
            jdbcTemplate.update("""
                UPDATE veterinary_doctorprofile
                SET bvc_number=?, bvc_type=?, division_code=?, specialization=?, years_experience=?,
                    consultation_fee=?, emergency_fee=?, clinic_name=?, clinic_address=?, updated_at=?
                WHERE id=?
                """, bvcNumber, bvcType, divisionCode, specialization, yearsExp, consultFee, emergFee, clinicName, clinicAddress, now, id);
        } else {
            jdbcTemplate.update("""
                INSERT INTO veterinary_doctorprofile
                (bvc_number, bvc_type, division_code, is_bvc_verified, approval_status, rejection_reason,
                 specialization, years_experience, consultation_fee, clinic_name, clinic_address,
                 created_at, updated_at, user_id, emergency_fee)
                VALUES (?, ?, ?, 0, 'pending', '', ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, bvcNumber, bvcType, divisionCode, specialization, yearsExp, consultFee, clinicName, clinicAddress, now, now, principal.getId(), emergFee);
            id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        }

        List<Map<String, Object>> saved = jdbcTemplate.queryForList("SELECT * FROM veterinary_doctorprofile WHERE id = ?", id);
        return ResponseEntity.status(HttpStatus.CREATED).body(!saved.isEmpty() ? saved.get(0) : Map.of("id", id, "approval_status", "pending"));
    }

    @GetMapping({"/profile", "/profile/"})
    public ResponseEntity<?> getDoctorProfile(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT d.*, u.username, u.email, u.first_name, u.last_name, u.avatar
            FROM veterinary_doctorprofile d
            LEFT JOIN accounts_customuser u ON d.user_id = u.id
            WHERE d.user_id = ? LIMIT 1
            """, principal.getId());
        if (rows.isEmpty()) {
            return ResponseEntity.ok(Map.of("user_id", principal.getId(), "approval_status", "unregistered", "has_profile", false));
        }
        return ResponseEntity.ok(rows.get(0));
    }

    @RequestMapping(value = {"/profile", "/profile/"}, method = {RequestMethod.PATCH, RequestMethod.PUT, RequestMethod.POST})
    public ResponseEntity<?> updateDoctorProfile(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id FROM veterinary_doctorprofile WHERE user_id = ? LIMIT 1", principal.getId());
        String now = Instant.now().toString();
        Long id;
        if (rows.isEmpty()) {
            String spec = body.get("specialization") != null && !body.get("specialization").toString().isBlank()
                    ? body.get("specialization").toString().trim() : "general";
            int yrs = intVal(body, "years_experience", "yearsExperience", 0);
            double cFee = dblVal(body, "consultation_fee", "consultationFee", 500.0);
            double eFee = parseOptionalFee(body.get("emergency_fee"), 0.0);
            String cName = body.get("clinic_name") != null ? body.get("clinic_name").toString().trim() : "";
            String cAddr = body.get("clinic_address") != null ? body.get("clinic_address").toString().trim() : "";
            String bvc = body.get("bvc_number") != null && !body.get("bvc_number").toString().isBlank()
                    ? body.get("bvc_number").toString().trim() : ("BVC-DOC-" + principal.getId());
            jdbcTemplate.update("""
                INSERT INTO veterinary_doctorprofile
                (bvc_number, bvc_type, division_code, is_bvc_verified, approval_status, rejection_reason,
                 specialization, years_experience, consultation_fee, emergency_fee, clinic_name, clinic_address,
                 created_at, updated_at, user_id)
                VALUES (?, 'permanent', 'DHK', 1, 'approved', '', ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, bvc, spec, yrs, cFee, eFee, cName, cAddr, now, now, principal.getId());
            id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        } else {
            id = ((Number) rows.get(0).get("id")).longValue();
            if (body.containsKey("clinic_name")) jdbcTemplate.update("UPDATE veterinary_doctorprofile SET clinic_name=?, updated_at=? WHERE id=?", body.get("clinic_name") != null ? body.get("clinic_name").toString() : "", now, id);
            if (body.containsKey("clinic_address")) jdbcTemplate.update("UPDATE veterinary_doctorprofile SET clinic_address=?, updated_at=? WHERE id=?", body.get("clinic_address") != null ? body.get("clinic_address").toString() : "", now, id);
            if (body.containsKey("specialization") && body.get("specialization") != null) jdbcTemplate.update("UPDATE veterinary_doctorprofile SET specialization=?, updated_at=? WHERE id=?", body.get("specialization").toString(), now, id);
            if (body.containsKey("years_experience")) jdbcTemplate.update("UPDATE veterinary_doctorprofile SET years_experience=?, updated_at=? WHERE id=?", intVal(body, "years_experience", "yearsExperience", 0), now, id);
            if (body.containsKey("consultation_fee")) jdbcTemplate.update("UPDATE veterinary_doctorprofile SET consultation_fee=?, updated_at=? WHERE id=?", parseOptionalFee(body.get("consultation_fee"), 0.0), now, id);
            if (body.containsKey("emergency_fee")) jdbcTemplate.update("UPDATE veterinary_doctorprofile SET emergency_fee=?, updated_at=? WHERE id=?", parseOptionalFee(body.get("emergency_fee"), 0.0), now, id);
        }
        List<Map<String, Object>> updated = jdbcTemplate.queryForList("SELECT * FROM veterinary_doctorprofile WHERE id = ?", id);
        return ResponseEntity.ok(updated.get(0));
    }

    private double parseOptionalFee(Object v, double def) {
        if (v == null) return def;
        String s = v.toString().trim();
        if (s.isEmpty()) return 0.0;
        try { return Double.parseDouble(s); } catch (Exception e) { return def; }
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
       DOCTOR DATE-SCHEDULES, AVAILABILITY & MANAGED SLOTS
       ═══════════════════════════════════════════════════════════════ */

    @GetMapping({"/date-schedules", "/date-schedules/"})
    public ResponseEntity<?> getDateSchedules(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, date, max_slots, is_active, created_at, doctor_id FROM appointments_doctordateschedule WHERE doctor_id = ? ORDER BY date DESC, id DESC",
                principal.getId());
        return ResponseEntity.ok(rows);
    }

    @PostMapping({"/date-schedules", "/date-schedules/"})
    public ResponseEntity<?> createDateSchedule(
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        if (body == null || body.get("date") == null || body.get("date").toString().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Date is required"));
        }
        String date = body.get("date").toString().trim();
        int maxSlots = 25;
        if (body.get("max_slots") != null && !body.get("max_slots").toString().isBlank()) {
            try { maxSlots = Integer.parseInt(body.get("max_slots").toString()); } catch (Exception ignored) {}
        }
        String now = Instant.now().toString();
        List<Map<String, Object>> existing = jdbcTemplate.queryForList(
                "SELECT id FROM appointments_doctordateschedule WHERE doctor_id = ? AND date = ? LIMIT 1",
                principal.getId(), date);
        Long scheduleId;
        if (!existing.isEmpty()) {
            scheduleId = ((Number) existing.get(0).get("id")).longValue();
            jdbcTemplate.update(
                    "UPDATE appointments_doctordateschedule SET max_slots = ?, is_active = 1 WHERE id = ?",
                    maxSlots, scheduleId);
        } else {
            jdbcTemplate.update(
                    "INSERT INTO appointments_doctordateschedule (date, max_slots, is_active, created_at, doctor_id) VALUES (?, ?, 1, ?, ?)",
                    date, maxSlots, now, principal.getId());
            scheduleId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", scheduleId,
                "date", date,
                "max_slots", maxSlots,
                "is_active", true,
                "created_at", now,
                "doctor_id", principal.getId()
        ));
    }

    @DeleteMapping({"/date-schedules/{id}", "/date-schedules/{id}/"})
    public ResponseEntity<?> deleteDateSchedule(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        int deleted = jdbcTemplate.update(
                "DELETE FROM appointments_doctordateschedule WHERE id = ?", id);
        if (deleted == 0) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Schedule not found"));
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping({"/availability", "/availability/"})
    public ResponseEntity<?> getDoctorAvailability(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM appointments_doctoravailability WHERE doctor_id = ? ORDER BY day_of_week ASC",
                principal.getId());
        return ResponseEntity.ok(rows);
    }

    @PostMapping({"/availability/bulk_setup", "/availability/bulk_setup/"})
    public ResponseEntity<?> bulkSetupAvailability(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        String startTime = str(body, "start_time", "startTime", "09:00");
        if (startTime.length() == 5) startTime += ":00";
        String endTime = str(body, "end_time", "endTime", "17:00");
        if (endTime.length() == 5) endTime += ":00";
        int duration = intVal(body, "slot_duration", "slotDuration", 30);
        int capacity = intVal(body, "capacity", "capacity", 1);

        List<Integer> days = new ArrayList<>();
        Object daysObj = body.get("days");
        if (daysObj instanceof List<?> rawDays) {
            for (Object d : rawDays) {
                if (d != null) {
                    try { days.add(Integer.parseInt(d.toString())); } catch (Exception ignored) {}
                }
            }
        }

        jdbcTemplate.update("DELETE FROM appointments_doctoravailability WHERE doctor_id = ?", principal.getId());
        for (int dow : days) {
            jdbcTemplate.update(
                    "INSERT INTO appointments_doctoravailability (day_of_week, start_time, end_time, slot_duration, is_active, doctor_id, capacity) VALUES (?, ?, ?, ?, 1, ?, ?)",
                    dow, startTime, endTime, duration, principal.getId(), capacity);
        }

        List<Map<String, Object>> saved = jdbcTemplate.queryForList(
                "SELECT * FROM appointments_doctoravailability WHERE doctor_id = ? ORDER BY day_of_week ASC",
                principal.getId());
        return ResponseEntity.ok(Map.of("ok", true, "results", saved, "count", saved.size()));
    }

    @PostMapping({"/availability", "/availability/"})
    public ResponseEntity<?> createDoctorAvailability(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        int dow = intVal(body, "day_of_week", "dayOfWeek", 1);
        String startTime = str(body, "start_time", "startTime", "09:00:00");
        String endTime = str(body, "end_time", "endTime", "17:00:00");
        int duration = intVal(body, "slot_duration", "slotDuration", 30);
        int capacity = intVal(body, "capacity", "capacity", 20);
        int isActive = (body.get("is_active") == null || Boolean.parseBoolean(body.get("is_active").toString())) ? 1 : 0;

        List<Map<String, Object>> existing = jdbcTemplate.queryForList(
                "SELECT id FROM appointments_doctoravailability WHERE doctor_id = ? AND day_of_week = ? LIMIT 1",
                principal.getId(), dow);
        Long id;
        if (!existing.isEmpty()) {
            id = ((Number) existing.get(0).get("id")).longValue();
            jdbcTemplate.update(
                    "UPDATE appointments_doctoravailability SET start_time=?, end_time=?, slot_duration=?, is_active=?, capacity=? WHERE id=?",
                    startTime, endTime, duration, isActive, capacity, id);
        } else {
            jdbcTemplate.update(
                    "INSERT INTO appointments_doctoravailability (day_of_week, start_time, end_time, slot_duration, is_active, doctor_id, capacity) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    dow, startTime, endTime, duration, isActive, principal.getId(), capacity);
            id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", id, "day_of_week", dow, "start_time", startTime, "end_time", endTime,
                "slot_duration", duration, "is_active", isActive == 1, "doctor_id", principal.getId(), "capacity", capacity
        ));
    }

    @RequestMapping(value = {"/availability/{id}", "/availability/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<?> updateDoctorAvailability(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> existing = jdbcTemplate.queryForList(
                "SELECT * FROM appointments_doctoravailability WHERE id = ? LIMIT 1", id);
        if (existing.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Availability record not found"));
        if (body.get("start_time") != null) jdbcTemplate.update("UPDATE appointments_doctoravailability SET start_time=? WHERE id=?", body.get("start_time").toString(), id);
        if (body.get("end_time") != null) jdbcTemplate.update("UPDATE appointments_doctoravailability SET end_time=? WHERE id=?", body.get("end_time").toString(), id);
        if (body.get("slot_duration") != null) jdbcTemplate.update("UPDATE appointments_doctoravailability SET slot_duration=? WHERE id=?", intVal(body, "slot_duration", "slotDuration", 30), id);
        if (body.get("is_active") != null) jdbcTemplate.update("UPDATE appointments_doctoravailability SET is_active=? WHERE id=?", Boolean.parseBoolean(body.get("is_active").toString()) ? 1 : 0, id);
        if (body.get("capacity") != null) jdbcTemplate.update("UPDATE appointments_doctoravailability SET capacity=? WHERE id=?", intVal(body, "capacity", "capacity", 20), id);
        return ResponseEntity.ok(jdbcTemplate.queryForList("SELECT * FROM appointments_doctoravailability WHERE id = ?", id).get(0));
    }

    @GetMapping({"/bookings/slots", "/bookings/slots/"})
    public ResponseEntity<?> getAvailableSlots(
            @RequestParam("doctor") Long doctorId,
            @RequestParam("date") String date) {
        List<Map<String, Object>> bookedRows = jdbcTemplate.queryForList(
                "SELECT time_slot FROM appointments_appointment WHERE doctor_id = ? AND appointment_date = ? AND lower(status) NOT IN ('cancelled','rejected')",
                doctorId, date);
        Set<String> booked = new HashSet<>();
        for (Map<String, Object> r : bookedRows) {
            if (r.get("time_slot") != null) booked.add(r.get("time_slot").toString());
        }
        List<String> defaultSlots = List.of("09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30");
        List<Map<String, Object>> slots = new ArrayList<>();
        for (String s : defaultSlots) {
            slots.add(Map.of("time", s, "available", !booked.contains(s)));
        }
        return ResponseEntity.ok(Map.of("doctor", doctorId, "date", date, "slots", slots));
    }

    @GetMapping({"/bookings", "/bookings/"})
    public ResponseEntity<?> getAppointmentBookings(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT a.*,
                   COALESCE(NULLIF(TRIM(COALESCE(d.first_name,'') || ' ' || COALESCE(d.last_name,'')), ''), d.username, 'Doctor') AS doctor_name,
                   COALESCE(NULLIF(TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')), ''), p.username, 'Pet Owner') AS pet_owner_name
            FROM appointments_appointment a
            LEFT JOIN accounts_customuser d ON a.doctor_id = d.id
            LEFT JOIN accounts_customuser p ON a.pet_owner_id = p.id
            WHERE a.pet_owner_id = ? OR a.doctor_id = ?
            ORDER BY a.id DESC
            """, principal.getId(), principal.getId());
        return ResponseEntity.ok(rows);
    }

    @PostMapping({"/bookings", "/bookings/"})
    public ResponseEntity<?> createAppointmentBooking(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        Long doctorId = longVal(body, "doctor", "doctor_id");
        if (doctorId == null) return ResponseEntity.badRequest().body(Map.of("error", "doctor is required"));
        String date = str(body, "appointment_date", "date", java.time.LocalDate.now().toString());
        String timeSlot = str(body, "time_slot", "time", "10:00");
        String petName = str(body, "pet_name", "petName", "Pet");
        String symptoms = str(body, "symptoms", "reason", "");
        String now = Instant.now().toString();

        jdbcTemplate.update("""
            INSERT INTO appointments_appointment
            (pet_name, symptoms, appointment_date, time_slot, status, created_at, updated_at, doctor_id, pet_owner_id)
            VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?)
            """, petName, symptoms, date, timeSlot, now, now, doctorId, principal.getId());
        Long id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        notificationService.notifyUser(
                principal.getId(), "appointment", "Appointment Requested",
                "Your appointment for " + petName + " on " + date + " at " + timeSlot + " has been submitted.",
                id, "appointment", "/dashboard");
        notificationService.notifyUser(
                doctorId, "appointment", "New Appointment Request",
                "New consultation request for " + petName + " on " + date + " at " + timeSlot + ".",
                id, "appointment", "/dashboard");
        return ResponseEntity.status(HttpStatus.CREATED).body(jdbcTemplate.queryForList("SELECT * FROM appointments_appointment WHERE id = ?", id).get(0));
    }

    @PatchMapping({"/bookings/{id}/approve", "/bookings/{id}/approve/"})
    public ResponseEntity<?> approveAppointment(@PathVariable("id") Long id, @AuthenticationPrincipal UserPrincipal principal) {
        return updateAppointmentStatus(id, "confirmed", principal);
    }

    @PatchMapping({"/bookings/{id}/reject", "/bookings/{id}/reject/"})
    public ResponseEntity<?> rejectAppointment(@PathVariable("id") Long id, @AuthenticationPrincipal UserPrincipal principal) {
        return updateAppointmentStatus(id, "rejected", principal);
    }

    @PatchMapping({"/bookings/{id}/complete", "/bookings/{id}/complete/"})
    public ResponseEntity<?> completeAppointment(@PathVariable("id") Long id, @AuthenticationPrincipal UserPrincipal principal) {
        return updateAppointmentStatus(id, "completed", principal);
    }

    @DeleteMapping({"/bookings/{id}", "/bookings/{id}/", "/{id}", "/{id}/"})
    public ResponseEntity<?> deleteAppointment(@PathVariable("id") Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT pet_owner_id, doctor_id FROM appointments_appointment WHERE id = ? LIMIT 1", id);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Appointment not found"));
        long ownerId = rows.get(0).get("pet_owner_id") instanceof Number n ? n.longValue() : -1L;
        long docId = rows.get(0).get("doctor_id") instanceof Number n ? n.longValue() : -1L;
        if (ownerId != principal.getId() && docId != principal.getId() && !"admin".equalsIgnoreCase(principal.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
        }
        jdbcTemplate.update("DELETE FROM appointments_appointment WHERE id = ?", id);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<?> updateAppointmentStatus(Long id, String status, UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        int updated = jdbcTemplate.update(
                "UPDATE appointments_appointment SET status = ?, updated_at = ? WHERE id = ?",
                status, Instant.now().toString(), id);
        if (updated == 0) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Appointment not found"));
        Map<String, Object> appt = jdbcTemplate.queryForList("SELECT * FROM appointments_appointment WHERE id = ?", id).get(0);
        if (appt.get("pet_owner_id") instanceof Number ownerId) {
            String nice = status.substring(0, 1).toUpperCase() + status.substring(1).toLowerCase();
            String pName = appt.get("pet_name") != null ? appt.get("pet_name").toString() : "your pet";
            notificationService.notifyUser(
                    ownerId.longValue(), "appointment", "Appointment " + nice,
                    "Your veterinary appointment for " + pName + " has been marked as " + status.toUpperCase() + ".",
                    id, "appointment", "/dashboard");
        }
        return ResponseEntity.ok(appt);
    }

    /* ═══════════════════════════════════════════════════════════════
       ADMIN DOCTOR ACTIVITY CONTROL (ADMIN ONLY)
       ═══════════════════════════════════════════════════════════════ */

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping({"/admin/doctor-activity/prescriptions", "/admin/doctor-activity/prescriptions/"})
    public ResponseEntity<?> adminGetPrescriptions(@RequestParam(value = "q", required = false) String q) {
        String sql = """
            SELECT p.*, d.username AS doctor_name, o.username AS owner_name
            FROM veterinary_prescription p
            LEFT JOIN accounts_customuser d ON p.doctor_id = d.id
            LEFT JOIN accounts_customuser o ON p.owner_id = o.id
            """;
        if (q != null && !q.isBlank()) {
            String like = "%" + q.trim().toLowerCase() + "%";
            return ResponseEntity.ok(jdbcTemplate.queryForList(sql + " WHERE lower(p.pet_name) LIKE ? OR lower(p.diagnosis) LIKE ? ORDER BY p.id DESC", like, like));
        }
        return ResponseEntity.ok(jdbcTemplate.queryForList(sql + " ORDER BY p.id DESC"));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping({"/admin/doctor-activity/{id}/prescriptions/delete", "/admin/doctor-activity/{id}/prescriptions/delete/"})
    public ResponseEntity<?> adminDeletePrescription(@PathVariable("id") Long id) {
        jdbcTemplate.update("UPDATE appointments_appointment SET prescription_id = NULL WHERE prescription_id = ?", id);
        jdbcTemplate.update("DELETE FROM veterinary_prescription WHERE id = ?", id);
        return ResponseEntity.ok(Map.of("ok", true, "deleted_id", id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping({"/admin/doctor-activity/consultations", "/admin/doctor-activity/consultations/"})
    public ResponseEntity<?> adminGetConsultations(
            @RequestParam(value = "status", defaultValue = "all") String status,
            @RequestParam(value = "q", required = false) String q) {
        StringBuilder sql = new StringBuilder("""
            SELECT e.*, d.username AS doctor_name, p.username AS patient_name
            FROM veterinary_emergencyrequest e
            LEFT JOIN accounts_customuser d ON e.doctor_id = d.id
            LEFT JOIN accounts_customuser p ON e.patient_id = p.id
            WHERE 1=1
            """);
        List<Object> params = new ArrayList<>();
        if (status != null && !status.isBlank() && !"all".equalsIgnoreCase(status)) {
            sql.append(" AND lower(e.status) = ?");
            params.add(status.toLowerCase());
        }
        if (q != null && !q.isBlank()) {
            sql.append(" AND (lower(COALESCE(e.message,'')) LIKE ? OR lower(COALESCE(p.username,'')) LIKE ?)");
            String like = "%" + q.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
        }
        sql.append(" ORDER BY e.id DESC LIMIT 200");
        return ResponseEntity.ok(jdbcTemplate.queryForList(sql.toString(), params.toArray()));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping({"/admin/doctor-activity/{id}/consultations/force-end", "/admin/doctor-activity/{id}/consultations/force-end/"})
    public ResponseEntity<?> adminForceEndConsultation(@PathVariable("id") Long id) {
        jdbcTemplate.update("UPDATE veterinary_emergencyrequest SET status = 'completed', updated_at = ? WHERE id = ?", Instant.now().toString(), id);
        return ResponseEntity.ok(Map.of("ok", true, "id", id, "status", "completed"));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping({"/admin/doctor-activity/{id}/consultations/reassign", "/admin/doctor-activity/{id}/consultations/reassign/"})
    public ResponseEntity<?> adminReassignConsultation(@PathVariable("id") Long id, @RequestBody Map<String, Object> body) {
        Long doctorId = longVal(body, "doctor_id", "doctorId");
        if (doctorId != null) {
            jdbcTemplate.update("UPDATE veterinary_emergencyrequest SET doctor_id = ?, updated_at = ? WHERE id = ?", doctorId, Instant.now().toString(), id);
        }
        return ResponseEntity.ok(Map.of("ok", true, "id", id, "doctor_id", doctorId != null ? doctorId : 0));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping({"/admin/doctor-activity/fees", "/admin/doctor-activity/fees/"})
    public ResponseEntity<?> adminGetDoctorFees() {
        return ResponseEntity.ok(jdbcTemplate.queryForList("""
            SELECT COALESCE(d.id, u.id) AS id, u.id AS user_id,
                   COALESCE(d.specialization, 'General Veterinary') AS specialization,
                   COALESCE(d.consultation_fee, 500) AS consultation_fee,
                   COALESCE(d.emergency_fee, 1000) AS emergency_fee,
                   COALESCE(d.clinic_name, 'PawHub Clinic') AS clinic_name,
                   COALESCE(d.approval_status, 'approved') AS approval_status,
                   COALESCE(d.bvc_number, '') AS bvc_number,
                   u.is_online, u.is_active, u.username, u.email,
                   COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username) AS full_name
            FROM accounts_customuser u
            LEFT JOIN veterinary_doctorprofile d ON d.user_id = u.id
            WHERE lower(u.role) = 'doctor'
            ORDER BY u.id ASC
            """));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping({"/admin/doctor-activity/{profileId}/fees/update", "/admin/doctor-activity/{profileId}/fees/update/"})
    public ResponseEntity<?> adminUpdateDoctorFee(@PathVariable("profileId") Long profileId, @RequestBody Map<String, Object> body) {
        String now = Instant.now().toString();
        if (body.get("consultation_fee") != null) {
            jdbcTemplate.update("UPDATE veterinary_doctorprofile SET consultation_fee = ?, updated_at = ? WHERE id = ?", dblVal(body, "consultation_fee", "consultationFee", 500), now, profileId);
        }
        if (body.get("emergency_fee") != null) {
            jdbcTemplate.update("UPDATE veterinary_doctorprofile SET emergency_fee = ?, updated_at = ? WHERE id = ?", dblVal(body, "emergency_fee", "emergencyFee", 1000), now, profileId);
        }
        return ResponseEntity.ok(Map.of("ok", true, "id", profileId));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping({"/admin/doctor-activity/emergencies", "/admin/doctor-activity/emergencies/"})
    public ResponseEntity<?> adminGetEmergencies(@RequestParam(value = "status", required = false) String status) {
        if (status != null && !status.isBlank()) {
            return ResponseEntity.ok(jdbcTemplate.queryForList("SELECT * FROM veterinary_emergencyrequest WHERE lower(status) = ? ORDER BY id DESC LIMIT 200", status.toLowerCase()));
        }
        return ResponseEntity.ok(jdbcTemplate.queryForList("SELECT * FROM veterinary_emergencyrequest ORDER BY id DESC LIMIT 200"));
    }

    private String str(Map<String, Object> m, String k1, String k2, String def) {
        Object v = m.get(k1) != null ? m.get(k1) : m.get(k2);
        return (v != null && !v.toString().isBlank()) ? v.toString().trim() : def;
    }

    private int intVal(Map<String, Object> m, String k1, String k2, int def) {
        Object v = m.get(k1) != null ? m.get(k1) : m.get(k2);
        if (v == null || v.toString().isBlank()) return def;
        try { return Integer.parseInt(v.toString()); } catch (Exception e) { return def; }
    }

    private double dblVal(Map<String, Object> m, String k1, String k2, double def) {
        Object v = m.get(k1) != null ? m.get(k1) : m.get(k2);
        if (v == null || v.toString().isBlank()) return def;
        try { return Double.parseDouble(v.toString()); } catch (Exception e) { return def; }
    }

    private Long longVal(Map<String, Object> m, String k1, String k2) {
        Object v = m.get(k1) != null ? m.get(k1) : m.get(k2);
        if (v == null || v.toString().isBlank()) return null;
        try { return Long.parseLong(v.toString()); } catch (Exception e) { return null; }
    }

    @GetMapping({"/slots", "/slots/"})
    public ResponseEntity<?> getManagedSlots(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT * FROM veterinary_appointmentslot WHERE doctor_id = ? ORDER BY id DESC",
                    principal.getId());
            return ResponseEntity.ok(rows);
        } catch (Exception e) {
            return ResponseEntity.ok(Collections.emptyList());
        }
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

    @PostMapping(value = {"/health-blogs", "/health-blogs/"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> createHealthBlogMultipart(
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "excerpt", required = false) String excerpt,
            @RequestParam(value = "content", required = false) String content,
            @RequestParam(value = "image", required = false) MultipartFile image,
            @RequestParam(value = "featured_image", required = false) MultipartFile featuredImage,
            @AuthenticationPrincipal UserPrincipal principal) {
        return saveNewHealthBlog(title, excerpt, content, image != null ? image : featuredImage, principal);
    }

    @PostMapping(value = {"/health-blogs", "/health-blogs/"}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> createHealthBlogJson(
            @RequestBody(required = false) Map<String, Object> jsonBody,
            @AuthenticationPrincipal UserPrincipal principal) {
        String title = jsonBody != null && jsonBody.get("title") != null ? jsonBody.get("title").toString() : null;
        String excerpt = jsonBody != null && jsonBody.get("excerpt") != null ? jsonBody.get("excerpt").toString() : "";
        String content = jsonBody != null && jsonBody.get("content") != null ? jsonBody.get("content").toString() : "";
        return saveNewHealthBlog(title, excerpt, content, null, principal);
    }

    private ResponseEntity<?> saveNewHealthBlog(String title, String excerpt, String content, MultipartFile image, UserPrincipal principal) {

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
                imgUrl = "/uploads/health_blogs/" + filename;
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

    @RequestMapping(value = {"/health-blogs/{slug}", "/health-blogs/{slug}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> updateHealthBlogMultipart(
            @PathVariable("slug") String slug,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "excerpt", required = false) String excerpt,
            @RequestParam(value = "content", required = false) String content,
            @RequestParam(value = "image", required = false) MultipartFile image,
            @RequestParam(value = "featured_image", required = false) MultipartFile featuredImage) {
        return saveUpdatedHealthBlog(slug, title, excerpt, content, image != null ? image : featuredImage);
    }

    @RequestMapping(value = {"/health-blogs/{slug}", "/health-blogs/{slug}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> updateHealthBlogJson(
            @PathVariable("slug") String slug,
            @RequestBody(required = false) Map<String, Object> jsonBody) {
        String title = jsonBody != null && jsonBody.get("title") != null ? jsonBody.get("title").toString() : null;
        String excerpt = jsonBody != null && jsonBody.get("excerpt") != null ? jsonBody.get("excerpt").toString() : null;
        String content = jsonBody != null && jsonBody.get("content") != null ? jsonBody.get("content").toString() : null;
        return saveUpdatedHealthBlog(slug, title, excerpt, content, null);
    }

    private ResponseEntity<?> saveUpdatedHealthBlog(String slug, String title, String excerpt, String content, MultipartFile image) {
        Long blogId = resolveBlogId(slug);
        if (blogId == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Blog article not found"));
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
                String imgUrl = "/uploads/health_blogs/" + filename;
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
        String rel = s;
        if (rel.startsWith("/")) rel = rel.substring(1);
        if (rel.startsWith("media/")) rel = rel.substring(6);
        else if (rel.startsWith("uploads/")) rel = rel.substring(8);

        Path p1 = Path.of("uploads", rel);
        Path p2 = Path.of("../uploads", rel);
        if (Files.exists(p1) || Files.exists(p2)) {
            return "/uploads/" + rel;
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

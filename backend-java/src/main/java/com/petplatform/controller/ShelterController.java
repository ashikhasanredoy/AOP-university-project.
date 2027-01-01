package com.petplatform.controller;

import com.petplatform.entity.Shelter;
import com.petplatform.repository.ShelterRepository;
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
import java.util.*;

@RestController
@RequestMapping({"/api/shelters", "/shelters"})
public class ShelterController {

    @Autowired
    private ShelterRepository shelterRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getShelters(
            @RequestParam(value = "verified", required = false) Boolean verified,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "page_size", defaultValue = "20") int pageSize) {

        int pageIdx = Math.max(0, page - 1);
        Page<Shelter> result;
        if (verified != null) {
            result = shelterRepository.findByIsVerified(verified, PageRequest.of(pageIdx, pageSize));
        } else {
            result = shelterRepository.findAll(PageRequest.of(pageIdx, pageSize));
        }

        Map<String, Object> res = new HashMap<>();
        res.put("count", result.getTotalElements());
        res.put("total_pages", result.getTotalPages());
        res.put("results", result.getContent());
        return ResponseEntity.ok(res);
    }

    @GetMapping({"/locations", "/locations/"})
    public ResponseEntity<?> getShelterLocations() {
        List<String> locs = jdbcTemplate.queryForList(
                "SELECT DISTINCT location FROM shelters_shelter WHERE location IS NOT NULL AND TRIM(location) != '' ORDER BY location ASC",
                String.class);
        return ResponseEntity.ok(locs);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping({"/admin/all", "/admin/all/"})
    public ResponseEntity<?> getAdminAllShelters() {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT s.*, u.username AS owner_username, u.email AS owner_email
            FROM shelters_shelter s
            LEFT JOIN accounts_customuser u ON s.owner_id = u.id
            ORDER BY s.id DESC
            """);
        return ResponseEntity.ok(Map.of("count", rows.size(), "results", rows));
    }

    @GetMapping({"/mine", "/mine/"})
    public ResponseEntity<?> getMyShelters(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM shelters_shelter WHERE owner_id = ? ORDER BY id DESC", principal.getId());
        return ResponseEntity.ok(rows);
    }

    @GetMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> getShelterById(@PathVariable Long id) {
        return shelterRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @RequestMapping(value = {"/{id}", "/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> updateShelterJson(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return shelterRepository.findById(id).map(s -> {
            if (body.get("name") != null) s.setName(body.get("name").toString());
            if (body.get("location") != null) s.setLocation(body.get("location").toString());
            if (body.get("address") != null) s.setAddress(body.get("address").toString());
            if (body.get("description") != null) s.setDescription(body.get("description").toString());
            if (body.get("phone") != null) s.setPhone(body.get("phone").toString());
            if (body.get("contact_email") != null) s.setContactEmail(body.get("contact_email").toString());
            if (body.get("website") != null) s.setWebsite(body.get("website").toString());
            if (body.get("is_verified") != null) s.setIsVerified(Boolean.parseBoolean(body.get("is_verified").toString()));
            if (body.get("capacity") != null && !body.get("capacity").toString().isBlank()) {
                try { s.setCapacity(Integer.parseInt(body.get("capacity").toString())); } catch (Exception ignored) {}
            }
            s.setUpdatedAt(Instant.now().toString());
            return ResponseEntity.ok(shelterRepository.save(s));
        }).orElse(ResponseEntity.notFound().build());
    }

    @RequestMapping(value = {"/{id}", "/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> updateShelterMultipart(@PathVariable Long id, MultipartHttpServletRequest request) {
        return shelterRepository.findById(id).map(s -> {
            if (request.getParameter("name") != null) s.setName(request.getParameter("name"));
            if (request.getParameter("location") != null) s.setLocation(request.getParameter("location"));
            if (request.getParameter("address") != null) s.setAddress(request.getParameter("address"));
            if (request.getParameter("description") != null) s.setDescription(request.getParameter("description"));
            if (request.getParameter("phone") != null) s.setPhone(request.getParameter("phone"));
            if (request.getParameter("contact_email") != null) s.setContactEmail(request.getParameter("contact_email"));
            if (request.getParameter("website") != null) s.setWebsite(request.getParameter("website"));
            if (request.getParameter("is_verified") != null) s.setIsVerified(Boolean.parseBoolean(request.getParameter("is_verified")));
            String capStr = request.getParameter("capacity");
            if (capStr != null && !capStr.isBlank()) {
                try { s.setCapacity(Integer.parseInt(capStr)); } catch (Exception ignored) {}
            }
            MultipartFile logoFile = request.getFile("logo");
            if (logoFile != null && !logoFile.isEmpty()) {
                try {
                    Path uploadDir = Path.of("uploads/shelters");
                    Files.createDirectories(uploadDir);
                    String ext = ".jpg";
                    String orig = logoFile.getOriginalFilename();
                    if (orig != null && orig.contains(".")) ext = orig.substring(orig.lastIndexOf("."));
                    String fileName = "shelter_" + id + "_" + System.currentTimeMillis() + ext;
                    Files.write(uploadDir.resolve(fileName), logoFile.getBytes());
                    s.setLogo("/uploads/shelters/" + fileName);
                } catch (Exception ignored) {}
            }
            s.setUpdatedAt(Instant.now().toString());
            return ResponseEntity.ok(shelterRepository.save(s));
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping({"/{id}/services", "/{id}/services/"})
    public ResponseEntity<?> getShelterServices(@PathVariable Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, name, service_type, description, price, price_unit, is_available, discount_percentage, capacity, shelter_id " +
                "FROM shelters_service WHERE shelter_id = ? ORDER BY id ASC", id);
        for (Map<String, Object> row : rows) {
            double price = row.get("price") != null ? ((Number) row.get("price")).doubleValue() : 0.0;
            int discount = row.get("discount_percentage") != null ? ((Number) row.get("discount_percentage")).intValue() : 0;
            row.put("discounted_price", discount > 0 ? Math.round(price * (1.0 - discount / 100.0)) : price);
        }
        return ResponseEntity.ok(rows);
    }

    @PostMapping({"/{id}/services", "/{id}/services/"})
    public ResponseEntity<?> addShelterService(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        String name = body.get("name") != null ? body.get("name").toString() : "Pet Service";
        String serviceType = body.get("service_type") != null ? body.get("service_type").toString() : "boarding";
        String description = body.get("description") != null ? body.get("description").toString() : "";
        double price = body.get("price") != null && !body.get("price").toString().isBlank() ? Double.parseDouble(body.get("price").toString()) : 500.0;
        String priceUnit = body.get("price_unit") != null ? body.get("price_unit").toString() : "per day";
        int durationDays = body.get("duration_days") != null && !body.get("duration_days").toString().isBlank() ? Integer.parseInt(body.get("duration_days").toString()) : 1;
        int discount = body.get("discount_percentage") != null && !body.get("discount_percentage").toString().isBlank() ? Integer.parseInt(body.get("discount_percentage").toString()) : 0;
        int capacity = body.get("capacity") != null && !body.get("capacity").toString().isBlank() ? Integer.parseInt(body.get("capacity").toString()) : 10;
        String now = Instant.now().toString();
        jdbcTemplate.update(
                "INSERT INTO shelters_service (name, service_type, description, price, price_unit, duration_days, is_available, created_at, shelter_id, discount_percentage, capacity) " +
                "VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)",
                name, serviceType, description, price, priceUnit, durationDays, now, id, discount, capacity);
        List<Map<String, Object>> inserted = jdbcTemplate.queryForList(
                "SELECT * FROM shelters_service WHERE shelter_id = ? ORDER BY id DESC LIMIT 1", id);
        if (!inserted.isEmpty()) {
            Map<String, Object> row = new HashMap<>(inserted.get(0));
            row.put("discounted_price", discount > 0 ? Math.round(price * (1.0 - discount / 100.0)) : price);
            return ResponseEntity.status(HttpStatus.CREATED).body(row);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("ok", true, "name", name, "price", price));
    }

    @DeleteMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> deleteShelter(@PathVariable Long id) {
        jdbcTemplate.update("DELETE FROM shelters_service WHERE shelter_id = ?", id);
        shelterRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = {"", "/"}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> createShelter(@RequestBody Shelter shelter, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) {
            shelter.setOwnerId(principal.getId());
        }
        if (shelter.getDescription() == null) shelter.setDescription("");
        if (shelter.getLocation() == null) shelter.setLocation("");
        if (shelter.getAddress() == null) shelter.setAddress("");
        if (shelter.getContactEmail() == null) shelter.setContactEmail("");
        if (shelter.getPhone() == null) shelter.setPhone("");
        if (shelter.getWebsite() == null) shelter.setWebsite("");
        if (shelter.getBkashNumber() == null) shelter.setBkashNumber("");
        shelter.setCreatedAt(Instant.now().toString());
        shelter.setUpdatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(shelterRepository.save(shelter));
    }

    @PostMapping(value = {"", "/"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> createShelterMultipart(MultipartHttpServletRequest request, @AuthenticationPrincipal UserPrincipal principal) {
        Shelter shelter = new Shelter();
        if (principal != null) {
            shelter.setOwnerId(principal.getId());
        }
        shelter.setName(request.getParameter("name") != null ? request.getParameter("name") : "My Shelter");
        shelter.setLocation(request.getParameter("location") != null ? request.getParameter("location") : "");
        shelter.setAddress(request.getParameter("address") != null ? request.getParameter("address") : "");
        shelter.setDescription(request.getParameter("description") != null ? request.getParameter("description") : "");
        shelter.setContactEmail(request.getParameter("contact_email") != null ? request.getParameter("contact_email") : "");
        shelter.setPhone(request.getParameter("phone") != null ? request.getParameter("phone") : "");
        shelter.setWebsite(request.getParameter("website") != null ? request.getParameter("website") : "");
        shelter.setBkashNumber(request.getParameter("bkash_number") != null ? request.getParameter("bkash_number") : "");

        String capStr = request.getParameter("capacity");
        if (capStr != null && !capStr.isBlank()) {
            try { shelter.setCapacity(Integer.parseInt(capStr)); } catch (Exception ignored) {}
        }

        MultipartFile logoFile = request.getFile("logo");
        if (logoFile != null && !logoFile.isEmpty()) {
            try {
                Path uploadDir = Path.of("uploads/shelters");
                Files.createDirectories(uploadDir);
                String ext = ".jpg";
                String orig = logoFile.getOriginalFilename();
                if (orig != null && orig.contains(".")) ext = orig.substring(orig.lastIndexOf("."));
                String fileName = "shelter_" + System.currentTimeMillis() + ext;
                Files.write(uploadDir.resolve(fileName), logoFile.getBytes());
                shelter.setLogo("/uploads/shelters/" + fileName);
            } catch (Exception ignored) {}
        }

        shelter.setCreatedAt(Instant.now().toString());
        shelter.setUpdatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(shelterRepository.save(shelter));
    }

    @RequestMapping(value = {"/{shelterId}/services/{serviceId}", "/{shelterId}/services/{serviceId}/", "/services/{serviceId}", "/services/{serviceId}/"},
            method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<?> updateShelterService(
            @PathVariable(value = "shelterId", required = false) Long shelterId,
            @PathVariable("serviceId") Long serviceId,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT * FROM shelters_service WHERE id = ? LIMIT 1", serviceId);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Service not found"));

        if (body.get("name") != null) jdbcTemplate.update("UPDATE shelters_service SET name = ? WHERE id = ?", body.get("name").toString(), serviceId);
        if (body.get("service_type") != null) jdbcTemplate.update("UPDATE shelters_service SET service_type = ? WHERE id = ?", body.get("service_type").toString(), serviceId);
        if (body.get("description") != null) jdbcTemplate.update("UPDATE shelters_service SET description = ? WHERE id = ?", body.get("description").toString(), serviceId);
        if (body.get("price") != null && !body.get("price").toString().isBlank()) {
            try { jdbcTemplate.update("UPDATE shelters_service SET price = ? WHERE id = ?", Double.parseDouble(body.get("price").toString()), serviceId); } catch (Exception ignored) {}
        }
        if (body.get("price_unit") != null) jdbcTemplate.update("UPDATE shelters_service SET price_unit = ? WHERE id = ?", body.get("price_unit").toString(), serviceId);
        if (body.get("duration_days") != null && !body.get("duration_days").toString().isBlank()) {
            try { jdbcTemplate.update("UPDATE shelters_service SET duration_days = ? WHERE id = ?", Integer.parseInt(body.get("duration_days").toString()), serviceId); } catch (Exception ignored) {}
        }
        if (body.get("discount_percentage") != null && !body.get("discount_percentage").toString().isBlank()) {
            try { jdbcTemplate.update("UPDATE shelters_service SET discount_percentage = ? WHERE id = ?", Integer.parseInt(body.get("discount_percentage").toString()), serviceId); } catch (Exception ignored) {}
        }
        if (body.get("capacity") != null && !body.get("capacity").toString().isBlank()) {
            try { jdbcTemplate.update("UPDATE shelters_service SET capacity = ? WHERE id = ?", Integer.parseInt(body.get("capacity").toString()), serviceId); } catch (Exception ignored) {}
        }
        if (body.containsKey("is_available")) {
            Object av = body.get("is_available");
            int val = (av instanceof Boolean b) ? (b ? 1 : 0) : ("true".equalsIgnoreCase(String.valueOf(av)) || "1".equals(String.valueOf(av)) ? 1 : 0);
            jdbcTemplate.update("UPDATE shelters_service SET is_available = ? WHERE id = ?", val, serviceId);
        }

        Map<String, Object> updated = jdbcTemplate.queryForList("SELECT * FROM shelters_service WHERE id = ?", serviceId).get(0);
        updated.put("is_available", updated.get("is_available") instanceof Number n && n.intValue() != 0);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping({"/{shelterId}/services/{serviceId}", "/{shelterId}/services/{serviceId}/", "/services/{serviceId}", "/services/{serviceId}/"})
    public ResponseEntity<?> deleteShelterService(
            @PathVariable(value = "shelterId", required = false) Long shelterId,
            @PathVariable("serviceId") Long serviceId,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT id FROM shelters_service WHERE id = ? LIMIT 1", serviceId);
        if (rows.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Service not found"));
        jdbcTemplate.update("UPDATE bookings_booking SET service_id = NULL WHERE service_id = ?", serviceId);
        jdbcTemplate.update("DELETE FROM shelters_service WHERE id = ?", serviceId);
        return ResponseEntity.noContent().build();
    }

    /* ═══════════════════════════════════════════════════════════════
       SHELTER REPORTS & ANALYTICS
       ═══════════════════════════════════════════════════════════════ */

    @GetMapping({"/reports/adoptions", "/reports/adoptions/"})
    public ResponseEntity<?> getAdoptionReport(
            @RequestParam(value = "start_date", required = false) String startDate,
            @RequestParam(value = "end_date", required = false) String endDate,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        StringBuilder sql = new StringBuilder("""
            SELECT p.name AS pet_name, p.breed AS pet_breed, p.age AS pet_age,
                   COALESCE(NULLIF(TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')), ''), u.username, 'Adopter') AS adopter_name,
                   COALESCE(u.email, '') AS adopter_email,
                   substr(COALESCE(ar.updated_at, ar.created_at), 1, 10) AS date
            FROM adoptions_adoptionrequest ar
            INNER JOIN pets_pet p ON ar.pet_id = p.id
            LEFT JOIN accounts_customuser u ON ar.requester_id = u.id
            WHERE lower(ar.status) IN ('approved', 'completed', 'pending')
            """);
        List<Object> params = new ArrayList<>();
        if (!"admin".equalsIgnoreCase(principal.getRole())) {
            sql.append(" AND (p.owner_id = ? OR ar.requester_id = ?)");
            params.add(principal.getId());
            params.add(principal.getId());
        }
        if (startDate != null && !startDate.isBlank()) {
            sql.append(" AND substr(COALESCE(ar.updated_at, ar.created_at), 1, 10) >= ?");
            params.add(startDate);
        }
        if (endDate != null && !endDate.isBlank()) {
            sql.append(" AND substr(COALESCE(ar.updated_at, ar.created_at), 1, 10) <= ?");
            params.add(endDate);
        }
        sql.append(" ORDER BY ar.id DESC LIMIT 200");

        List<Map<String, Object>> adoptions = jdbcTemplate.queryForList(sql.toString(), params.toArray());
        Map<String, Integer> byDate = new TreeMap<>();
        for (Map<String, Object> a : adoptions) {
            String d = a.get("date") != null ? a.get("date").toString() : "Unknown";
            byDate.put(d, byDate.getOrDefault(d, 0) + 1);
        }
        List<Map<String, Object>> chartData = new ArrayList<>();
        for (Map.Entry<String, Integer> e : byDate.entrySet()) {
            chartData.add(Map.of("date", e.getKey(), "adoptions", e.getValue()));
        }

        return ResponseEntity.ok(Map.of(
                "total_adoptions", adoptions.size(),
                "adoptions", adoptions,
                "chart_data", chartData
        ));
    }

    @GetMapping({"/reports/health", "/reports/health/"})
    public ResponseEntity<?> getHealthReport(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        String sql = "admin".equalsIgnoreCase(principal.getRole())
                ? "SELECT id, name, pet_type, is_vaccinated FROM pets_pet ORDER BY id DESC LIMIT 200"
                : "SELECT id, name, pet_type, is_vaccinated FROM pets_pet WHERE owner_id = ? ORDER BY id DESC LIMIT 200";
        List<Map<String, Object>> petRows = "admin".equalsIgnoreCase(principal.getRole())
                ? jdbcTemplate.queryForList(sql)
                : jdbcTemplate.queryForList(sql, principal.getId());

        String today = java.time.LocalDate.now().toString();
        List<Map<String, Object>> pets = new ArrayList<>();
        int urgentCount = 0;

        for (Map<String, Object> p : petRows) {
            Long petId = ((Number) p.get("id")).longValue();
            List<Map<String, Object>> recs = jdbcTemplate.queryForList(
                    "SELECT title, record_type, date, next_due_date FROM pets_healthrecord WHERE pet_id = ? ORDER BY id DESC LIMIT 1",
                    petId);
            String latestRecord = "No records";
            String lastVisit = null;
            String nextDue = null;
            boolean urgent = false;
            if (!recs.isEmpty()) {
                Map<String, Object> r = recs.get(0);
                latestRecord = r.get("title") != null ? r.get("title").toString() : "Checkup";
                lastVisit = r.get("date") != null ? r.get("date").toString() : null;
                nextDue = r.get("next_due_date") != null ? r.get("next_due_date").toString() : null;
                if (nextDue != null && !nextDue.isBlank() && nextDue.compareTo(today) < 0) {
                    urgent = true;
                }
            }
            if (urgent) urgentCount++;

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", petId);
            item.put("name", p.get("name"));
            item.put("type", p.get("pet_type"));
            item.put("is_vaccinated", p.get("is_vaccinated") != null && ((Number) p.get("is_vaccinated")).intValue() != 0);
            item.put("latest_record", latestRecord);
            item.put("last_visit", lastVisit);
            item.put("next_due_date", nextDue);
            item.put("needs_urgent_care", urgent);
            pets.add(item);
        }

        return ResponseEntity.ok(Map.of(
                "total_pets", pets.size(),
                "urgent_care_count", urgentCount,
                "pets", pets
        ));
    }

    @GetMapping({"/reports/bookings", "/reports/bookings/"})
    public ResponseEntity<?> getBookingReport(
            @RequestParam(value = "start_date", required = false) String startDate,
            @RequestParam(value = "end_date", required = false) String endDate,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        StringBuilder sql = new StringBuilder("""
            SELECT b.id, b.start_date, b.status, b.total_price, b.created_at,
                   COALESCE(NULLIF(TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')), ''), u.username, 'Customer') AS customer,
                   COALESCE(sv.name, 'Shelter Service') AS service_name
            FROM bookings_booking b
            INNER JOIN shelters_shelter sh ON b.shelter_id = sh.id
            LEFT JOIN accounts_customuser u ON b.user_id = u.id
            LEFT JOIN shelters_service sv ON b.service_id = sv.id
            WHERE 1=1
            """);
        List<Object> params = new ArrayList<>();
        if (!"admin".equalsIgnoreCase(principal.getRole())) {
            sql.append(" AND (sh.owner_id = ? OR b.user_id = ?)");
            params.add(principal.getId());
            params.add(principal.getId());
        }
        if (startDate != null && !startDate.isBlank()) {
            sql.append(" AND substr(COALESCE(b.start_date, b.created_at), 1, 10) >= ?");
            params.add(startDate);
        }
        if (endDate != null && !endDate.isBlank()) {
            sql.append(" AND substr(COALESCE(b.start_date, b.created_at), 1, 10) <= ?");
            params.add(endDate);
        }
        sql.append(" ORDER BY b.id DESC LIMIT 200");

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql.toString(), params.toArray());
        List<Map<String, Object>> bookings = new ArrayList<>();
        Map<String, Integer> byDate = new TreeMap<>();
        Map<String, Integer> byStatus = new LinkedHashMap<>();
        Map<String, Integer> byService = new HashMap<>();

        for (Map<String, Object> r : rows) {
            String rawStatus = r.get("status") != null ? r.get("status").toString() : "pending";
            String statusLabel = formatStatusLabel(rawStatus);
            double price = r.get("total_price") instanceof Number ? ((Number) r.get("total_price")).doubleValue() : 0.0;
            String sd = r.get("start_date") != null ? r.get("start_date").toString() : "";
            String dateKey = sd.length() >= 10 ? sd.substring(0, 10) : "Unknown";
            String svcName = r.get("service_name") != null ? r.get("service_name").toString() : "Shelter Service";

            Map<String, Object> b = new LinkedHashMap<>();
            b.put("customer", r.get("customer"));
            b.put("service_name", svcName);
            b.put("start_date", dateKey);
            b.put("status", statusLabel);
            b.put("total_price", price);
            bookings.add(b);

            byDate.put(dateKey, byDate.getOrDefault(dateKey, 0) + 1);
            byStatus.put(statusLabel, byStatus.getOrDefault(statusLabel, 0) + 1);
            byService.put(svcName, byService.getOrDefault(svcName, 0) + 1);
        }

        List<Map<String, Object>> chartData = new ArrayList<>();
        for (Map.Entry<String, Integer> e : byDate.entrySet()) {
            chartData.add(Map.of("date", e.getKey(), "bookings", e.getValue()));
        }
        List<Map<String, Object>> breakdown = new ArrayList<>();
        for (Map.Entry<String, Integer> e : byStatus.entrySet()) {
            breakdown.add(Map.of("name", e.getKey(), "value", e.getValue()));
        }
        List<Map<String, Object>> topServices = byService.entrySet().stream()
                .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                .limit(6)
                .map(e -> Map.<String, Object>of("name", e.getKey(), "value", e.getValue()))
                .toList();

        return ResponseEntity.ok(Map.of(
                "total_bookings", bookings.size(),
                "bookings", bookings,
                "chart_data", chartData,
                "breakdown", breakdown,
                "top_services", topServices
        ));
    }

    @GetMapping({"/reports/revenue", "/reports/revenue/"})
    public ResponseEntity<?> getRevenueReport(
            @RequestParam(value = "start_date", required = false) String startDate,
            @RequestParam(value = "end_date", required = false) String endDate,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        StringBuilder sql = new StringBuilder("""
            SELECT b.total_price, substr(COALESCE(b.start_date, b.created_at), 1, 10) AS date,
                   COALESCE(sv.name, 'Shelter Service') AS service_name
            FROM bookings_booking b
            INNER JOIN shelters_shelter sh ON b.shelter_id = sh.id
            LEFT JOIN shelters_service sv ON b.service_id = sv.id
            WHERE lower(b.status) NOT IN ('cancelled', 'rejected')
            """);
        List<Object> params = new ArrayList<>();
        if (!"admin".equalsIgnoreCase(principal.getRole())) {
            sql.append(" AND (sh.owner_id = ? OR b.user_id = ?)");
            params.add(principal.getId());
            params.add(principal.getId());
        }
        if (startDate != null && !startDate.isBlank()) {
            sql.append(" AND substr(COALESCE(b.start_date, b.created_at), 1, 10) >= ?");
            params.add(startDate);
        }
        if (endDate != null && !endDate.isBlank()) {
            sql.append(" AND substr(COALESCE(b.start_date, b.created_at), 1, 10) <= ?");
            params.add(endDate);
        }

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql.toString(), params.toArray());
        double totalRevenue = 0.0;
        Map<String, Double> revByDate = new TreeMap<>();
        Map<String, Integer> countByDate = new TreeMap<>();
        Map<String, Double> revByService = new LinkedHashMap<>();

        for (Map<String, Object> r : rows) {
            double price = r.get("total_price") instanceof Number ? ((Number) r.get("total_price")).doubleValue() : 0.0;
            String date = r.get("date") != null ? r.get("date").toString() : "Unknown";
            String svc = r.get("service_name") != null ? r.get("service_name").toString() : "Shelter Service";
            totalRevenue += price;
            revByDate.put(date, revByDate.getOrDefault(date, 0.0) + price);
            countByDate.put(date, countByDate.getOrDefault(date, 0) + 1);
            revByService.put(svc, revByService.getOrDefault(svc, 0.0) + price);
        }

        List<Map<String, Object>> chartData = new ArrayList<>();
        for (Map.Entry<String, Double> e : revByDate.entrySet()) {
            chartData.add(Map.of(
                    "date", e.getKey(),
                    "revenue", e.getValue(),
                    "bookings_count", countByDate.getOrDefault(e.getKey(), 1)
            ));
        }
        List<Map<String, Object>> breakdown = new ArrayList<>();
        for (Map.Entry<String, Double> e : revByService.entrySet()) {
            breakdown.add(Map.of("name", e.getKey(), "value", e.getValue()));
        }

        return ResponseEntity.ok(Map.of(
                "total_revenue", totalRevenue,
                "chart_data", chartData,
                "breakdown", breakdown
        ));
    }

    private String formatStatusLabel(String raw) {
        if (raw == null || raw.isBlank()) return "Pending";
        String cleaned = raw.replace("_", " ").trim().toLowerCase();
        String[] parts = cleaned.split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String part : parts) {
            if (!part.isEmpty()) {
                if (sb.length() > 0) sb.append(" ");
                sb.append(Character.toUpperCase(part.charAt(0))).append(part.substring(1));
            }
        }
        return sb.toString();
    }
}

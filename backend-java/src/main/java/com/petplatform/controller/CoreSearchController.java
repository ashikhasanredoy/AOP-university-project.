package com.petplatform.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/core")
public class CoreSearchController {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping({"/search", "/search/"})
    public ResponseEntity<?> globalSearch(
            @RequestParam(value = "q", defaultValue = "") String rawQuery,
            @RequestParam(value = "category", defaultValue = "all") String rawCategory) {
        String q = rawQuery == null ? "" : rawQuery.trim();
        if (q.length() < 1) {
            return ResponseEntity.ok(Map.of("query", q, "results", List.of(), "count", 0));
        }

        String cat = rawCategory == null ? "all" : rawCategory.trim().toLowerCase();
        String like = "%" + q.toLowerCase() + "%";
        int perGroupLimit = "all".equals(cat) ? 6 : 20;
        List<Map<String, Object>> results = new ArrayList<>();

        if ("all".equals(cat) || "pets".equals(cat)) {
            try {
                List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                    SELECT id, name, pet_type, breed, location, status, listing_type, price
                    FROM pets_pet
                    WHERE lower(COALESCE(name,'')) LIKE ?
                       OR lower(COALESCE(breed,'')) LIKE ?
                       OR lower(COALESCE(pet_type,'')) LIKE ?
                       OR lower(COALESCE(location,'')) LIKE ?
                    ORDER BY id DESC
                    LIMIT ?
                    """, like, like, like, like, perGroupLimit);
                for (Map<String, Object> r : rows) {
                    String breed = r.get("breed") != null && !r.get("breed").toString().isBlank() ? " · " + r.get("breed") : "";
                    String loc = r.get("location") != null && !r.get("location").toString().isBlank() ? " · " + r.get("location") : "";
                    results.add(item(r.get("id"), "pet", str(r.get("name"), "Pet"),
                            str(r.get("pet_type"), "Pet") + breed + loc,
                            "/pets/" + r.get("id")));
                }
            } catch (Exception ignored) {}
        }

        if ("all".equals(cat) || "shelters".equals(cat)) {
            try {
                List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                    SELECT id, name, location, phone
                    FROM shelters_shelter
                    WHERE lower(COALESCE(name,'')) LIKE ?
                       OR lower(COALESCE(location,'')) LIKE ?
                       OR lower(COALESCE(description,'')) LIKE ?
                    ORDER BY id DESC
                    LIMIT ?
                    """, like, like, like, perGroupLimit);
                for (Map<String, Object> r : rows) {
                    results.add(item(r.get("id"), "shelter", str(r.get("name"), "Shelter"),
                            str(r.get("location"), "Verified Pet Shelter"),
                            "/shelters/" + r.get("id")));
                }
            } catch (Exception ignored) {}
        }

        if ("all".equals(cat) || "products".equals(cat) || "shop".equals(cat)) {
            try {
                List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                    SELECT id, name, category, brand, price
                    FROM products_product
                    WHERE lower(COALESCE(name,'')) LIKE ?
                       OR lower(COALESCE(category,'')) LIKE ?
                       OR lower(COALESCE(brand,'')) LIKE ?
                       OR lower(COALESCE(description,'')) LIKE ?
                    ORDER BY id DESC
                    LIMIT ?
                    """, like, like, like, like, perGroupLimit);
                for (Map<String, Object> r : rows) {
                    String catLabel = str(r.get("category"), "Shop Item");
                    String priceStr = r.get("price") != null ? " · ৳" + r.get("price") : "";
                    results.add(item(r.get("id"), "product", str(r.get("name"), "Product"),
                            catLabel + priceStr,
                            "/shop?search=" + q));
                }
            } catch (Exception ignored) {}
        }

        if ("all".equals(cat) || "users".equals(cat) || "doctors".equals(cat)) {
            try {
                List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                    SELECT u.id, u.username, u.first_name, u.last_name, u.email, u.role, u.location,
                           dp.specialization, dp.clinic_name
                    FROM accounts_customuser u
                    LEFT JOIN veterinary_doctorprofile dp ON dp.user_id = u.id
                    WHERE lower(COALESCE(u.username,'')) LIKE ?
                       OR lower(COALESCE(u.first_name,'')) LIKE ?
                       OR lower(COALESCE(u.last_name,'')) LIKE ?
                       OR lower(COALESCE(u.email,'')) LIKE ?
                       OR lower(COALESCE(dp.specialization,'')) LIKE ?
                       OR lower(COALESCE(dp.clinic_name,'')) LIKE ?
                    ORDER BY CASE WHEN lower(u.role) = 'doctor' THEN 0 ELSE 1 END, u.id DESC
                    LIMIT ?
                    """, like, like, like, like, like, like, perGroupLimit);
                for (Map<String, Object> r : rows) {
                    String full = (str(r.get("first_name"), "") + " " + str(r.get("last_name"), "")).trim();
                    String displayName = !full.isEmpty() ? full : str(r.get("username"), "User");
                    String role = str(r.get("role"), "owner").toLowerCase();
                    boolean isDoc = "doctor".equals(role);
                    String subtitle = isDoc
                            ? (str(r.get("specialization"), "Veterinarian") + (r.get("clinic_name") != null && !r.get("clinic_name").toString().isBlank() ? " · " + r.get("clinic_name") : ""))
                            : (role + (r.get("location") != null && !r.get("location").toString().isBlank() ? " · " + r.get("location") : ""));
                    results.add(item(r.get("id"), isDoc ? "doctor" : "user",
                            isDoc ? "Dr. " + displayName : displayName,
                            subtitle,
                            isDoc ? "/veterinarians" : "/users/" + r.get("id")));
                }
            } catch (Exception ignored) {}
        }

        if ("all".equals(cat) || "health".equals(cat)) {
            try {
                List<Map<String, Object>> blogs = jdbcTemplate.queryForList("""
                    SELECT id, title, category
                    FROM veterinary_healthblog
                    WHERE lower(COALESCE(title,'')) LIKE ?
                       OR lower(COALESCE(content,'')) LIKE ?
                       OR lower(COALESCE(category,'')) LIKE ?
                    ORDER BY id DESC
                    LIMIT ?
                    """, like, like, like, perGroupLimit);
                for (Map<String, Object> r : blogs) {
                    results.add(item(r.get("id"), "health", str(r.get("title"), "Health Article"),
                            "Health Blog · " + str(r.get("category"), "General"),
                            "/health-blogs"));
                }
            } catch (Exception ignored) {}

            try {
                List<Map<String, Object>> rxs = jdbcTemplate.queryForList("""
                    SELECT id, pet_name, pet_type, diagnosis, prescription_id
                    FROM veterinary_prescription
                    WHERE lower(COALESCE(pet_name,'')) LIKE ?
                       OR lower(COALESCE(diagnosis,'')) LIKE ?
                       OR lower(COALESCE(prescription_id,'')) LIKE ?
                    ORDER BY id DESC
                    LIMIT ?
                    """, like, like, like, Math.min(perGroupLimit, 5));
                for (Map<String, Object> r : rxs) {
                    results.add(item(r.get("id"), "prescription",
                            "Rx " + str(r.get("prescription_id"), "#" + r.get("id")) + " — " + str(r.get("pet_name"), "Pet"),
                            str(r.get("diagnosis"), "Medical Record"),
                            "/dashboard"));
                }
            } catch (Exception ignored) {}
        }

        if ("all".equals(cat) || "adoptions".equals(cat)) {
            try {
                List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                    SELECT ar.id, ar.status, ar.message, p.name AS pet_name, p.id AS pet_id
                    FROM adoptions_adoptionrequest ar
                    LEFT JOIN pets_pet p ON ar.pet_id = p.id
                    WHERE lower(COALESCE(p.name,'')) LIKE ?
                       OR lower(COALESCE(ar.message,'')) LIKE ?
                       OR lower(COALESCE(ar.status,'')) LIKE ?
                    ORDER BY ar.id DESC
                    LIMIT ?
                    """, like, like, like, perGroupLimit);
                for (Map<String, Object> r : rows) {
                    results.add(item(r.get("id"), "adoption",
                            "Adoption Request · " + str(r.get("pet_name"), "Pet"),
                            "Status: " + str(r.get("status"), "pending"),
                            "/dashboard"));
                }
            } catch (Exception ignored) {}
        }

        if ("all".equals(cat) || "bookings".equals(cat)) {
            try {
                List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                    SELECT b.id, b.status, b.tracking_id, p.name AS pet_name, s.name AS shelter_name
                    FROM bookings_booking b
                    LEFT JOIN pets_pet p ON b.pet_id = p.id
                    LEFT JOIN shelters_shelter s ON b.shelter_id = s.id
                    WHERE lower(COALESCE(p.name,'')) LIKE ?
                       OR lower(COALESCE(s.name,'')) LIKE ?
                       OR lower(COALESCE(b.tracking_id,'')) LIKE ?
                    ORDER BY b.id DESC
                    LIMIT ?
                    """, like, like, like, perGroupLimit);
                for (Map<String, Object> r : rows) {
                    results.add(item(r.get("id"), "booking",
                            str(r.get("shelter_name"), "Shelter Booking") + " · " + str(r.get("pet_name"), "Pet"),
                            "Status: " + str(r.get("status"), "pending"),
                            "/dashboard"));
                }
            } catch (Exception ignored) {}
        }

        return ResponseEntity.ok(Map.of(
                "query", q,
                "category", cat,
                "count", results.size(),
                "results", results
        ));
    }

    private Map<String, Object> item(Object id, String type, String title, String subtitle, String link) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("type", type);
        m.put("title", title);
        m.put("subtitle", subtitle);
        m.put("link", link);
        return m;
    }

    private String str(Object v, String def) {
        if (v == null) return def;
        String s = v.toString().trim();
        return s.isEmpty() ? def : s;
    }
}

package com.petplatform.controller;

import com.petplatform.entity.AdoptionRequest;
import com.petplatform.repository.AdoptionRequestRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/adoptions")
public class AdoptionController {

    @Autowired
    private AdoptionRequestRepository adoptionRequestRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private com.petplatform.service.NotificationService notificationService;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getAdoptions(
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "page_size", defaultValue = "20") int pageSize) {

        int pageIdx = Math.max(0, page - 1);
        Page<AdoptionRequest> result = (status != null && !status.isEmpty())
                ? adoptionRequestRepository.findByStatus(status, PageRequest.of(pageIdx, pageSize))
                : adoptionRequestRepository.findAll(PageRequest.of(pageIdx, pageSize));

        Map<String, Object> res = new HashMap<>();
        res.put("count", result.getTotalElements());
        res.put("results", result.getContent());
        return ResponseEntity.ok(res);
    }

    @GetMapping({"/mine", "/mine/"})
    public ResponseEntity<?> getMyAdoptions(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT ar.*, p.name AS pet_name, p.pet_type, p.breed, p.photo AS pet_photo, p.location AS pet_location,
                   p.listing_type, p.price AS pet_price, p.owner_id,
                   COALESCE(NULLIF(TRIM(COALESCE(o.first_name,'') || ' ' || COALESCE(o.last_name,'')), ''), o.username, 'Owner') AS owner_name,
                   o.username AS owner_username, o.email AS owner_email, o.phone AS owner_phone, o.location AS owner_location
            FROM adoptions_adoptionrequest ar
            LEFT JOIN pets_pet p ON ar.pet_id = p.id
            LEFT JOIN accounts_customuser o ON p.owner_id = o.id
            WHERE ar.requester_id = ?
            ORDER BY ar.id DESC
            """, principal.getId());
        for (Map<String, Object> r : rows) {
            r.put("pet", r.get("pet_id"));
            r.put("requester", r.get("requester_id"));
            if (r.get("pet_id") != null) {
                Map<String, Object> pd = new LinkedHashMap<>();
                pd.put("id", r.get("pet_id"));
                pd.put("name", r.get("pet_name") != null ? r.get("pet_name") : ("Pet #" + r.get("pet_id")));
                pd.put("pet_type", r.get("pet_type"));
                pd.put("breed", r.get("breed"));
                pd.put("photo", r.get("pet_photo"));
                pd.put("location", r.get("pet_location"));
                pd.put("listing_type", r.get("listing_type"));
                pd.put("price", r.get("pet_price"));
                r.put("pet_detail", pd);
            }
            if (r.get("owner_id") != null) {
                Map<String, Object> od = new LinkedHashMap<>();
                od.put("id", r.get("owner_id"));
                od.put("username", r.getOrDefault("owner_name", r.getOrDefault("owner_username", "Owner")));
                od.put("full_name", r.getOrDefault("owner_name", "Owner"));
                od.put("email", r.get("owner_email"));
                od.put("phone", r.get("owner_phone"));
                od.put("location", r.get("owner_location"));
                r.put("owner_detail", od);
            }
        }
        return ResponseEntity.ok(rows);
    }

    @GetMapping({"/incoming", "/incoming/"})
    public ResponseEntity<?> getIncomingAdoptions(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT ar.*, p.name AS pet_name, p.pet_type, p.breed, p.photo AS pet_photo, p.location AS pet_location,
                   p.listing_type, p.price AS pet_price,
                   COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'User') AS requester_name,
                   u.username AS requester_username, u.email AS requester_email,
                   u.phone AS requester_phone, u.location AS requester_location, u.avatar AS requester_avatar
            FROM adoptions_adoptionrequest ar
            INNER JOIN pets_pet p ON ar.pet_id = p.id
            LEFT JOIN accounts_customuser u ON ar.requester_id = u.id
            WHERE p.owner_id = ?
            ORDER BY ar.id DESC
            """, principal.getId());
        for (Map<String, Object> r : rows) {
            r.put("pet", r.get("pet_id"));
            r.put("requester", r.get("requester_id"));
            if (r.get("pet_id") != null) {
                Map<String, Object> pd = new LinkedHashMap<>();
                pd.put("id", r.get("pet_id"));
                pd.put("name", r.get("pet_name") != null ? r.get("pet_name") : ("Pet #" + r.get("pet_id")));
                pd.put("pet_type", r.get("pet_type"));
                pd.put("breed", r.get("breed"));
                pd.put("photo", r.get("pet_photo"));
                pd.put("location", r.get("pet_location"));
                pd.put("listing_type", r.get("listing_type"));
                pd.put("price", r.get("pet_price"));
                r.put("pet_detail", pd);
            }
            if (r.get("requester_id") != null) {
                Map<String, Object> rd = new LinkedHashMap<>();
                rd.put("id", r.get("requester_id"));
                rd.put("username", r.getOrDefault("requester_name", r.getOrDefault("requester_username", "User")));
                rd.put("full_name", r.getOrDefault("requester_name", "User"));
                rd.put("email", r.get("requester_email"));
                rd.put("phone", r.get("requester_phone"));
                rd.put("location", r.get("requester_location"));
                rd.put("avatar", r.get("requester_avatar"));
                r.put("requester_detail", rd);
            }
        }
        return ResponseEntity.ok(rows);
    }

    @DeleteMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> deleteAdoption(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        if (!adoptionRequestRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Adoption request not found"));
        }
        adoptionRequestRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createAdoption(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        AdoptionRequest req = new AdoptionRequest();
        if (principal != null) req.setRequesterId(principal.getId());
        Object petObj = body.get("pet_id") != null ? body.get("pet_id") : body.get("pet");
        if (petObj != null && !petObj.toString().isBlank()) {
            Long petId = Long.parseLong(petObj.toString());
            if (principal != null) {
                List<Map<String, Object>> petRows = jdbcTemplate.queryForList(
                        "SELECT owner_id FROM pets_pet WHERE id = ? LIMIT 1", petId);
                if (!petRows.isEmpty() && petRows.get(0).get("owner_id") != null) {
                    long petOwnerId = ((Number) petRows.get(0).get("owner_id")).longValue();
                    if (petOwnerId == principal.getId()) {
                        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                                .body(Map.of("error", "You cannot send an adoption request for your own pet."));
                    }
                }
            }
            req.setPetId(petId);
        }
        req.setMessage(body.get("message") != null ? body.get("message").toString() : "");
        req.setOwnerResponse(body.get("owner_response") != null ? body.get("owner_response").toString() : "");
        req.setHomeDescription(body.get("home_description") != null ? body.get("home_description").toString() : "");
        req.setExperienceLevel(body.get("experience_level") != null ? body.get("experience_level").toString() : "none");
        Object hop = body.get("has_other_pets");
        req.setHasOtherPets(hop instanceof Boolean ? (Boolean) hop : (hop != null && ("true".equalsIgnoreCase(hop.toString()) || "1".equals(hop.toString()))));
        Object hc = body.get("has_children");
        req.setHasChildren(hc instanceof Boolean ? (Boolean) hc : (hc != null && ("true".equalsIgnoreCase(hc.toString()) || "1".equals(hc.toString()))));
        req.setStatus("pending");
        req.setCreatedAt(Instant.now().toString());
        req.setUpdatedAt(Instant.now().toString());
        AdoptionRequest saved = adoptionRequestRepository.save(req);
        if (saved.getRequesterId() != null) {
            notificationService.notifyUser(
                    saved.getRequesterId(), "adoption", "Adoption Request Sent",
                    "Your adoption/buying request has been sent to the pet owner.",
                    saved.getId(), "adoption", "/dashboard");
        }
        if (saved.getPetId() != null) {
            List<Map<String, Object>> pRows = jdbcTemplate.queryForList(
                    "SELECT owner_id, name FROM pets_pet WHERE id = ? LIMIT 1", saved.getPetId());
            if (!pRows.isEmpty() && pRows.get(0).get("owner_id") instanceof Number ownId) {
                notificationService.notifyUser(
                        ownId.longValue(), "adoption", "New Adoption Request",
                        "Someone sent an adoption request for " + pRows.get(0).get("name") + ".",
                        saved.getId(), "adoption", "/dashboard");
            }
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PatchMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String status = body.get("status");
        return adoptionRequestRepository.findById(id).map(r -> {
            if (status != null) r.setStatus(status);
            if (body.get("owner_response") != null) r.setOwnerResponse(body.get("owner_response"));
            r.setUpdatedAt(Instant.now().toString());
            AdoptionRequest saved = adoptionRequestRepository.save(r);
            if (status != null && saved.getRequesterId() != null) {
                String nice = status.substring(0, 1).toUpperCase() + status.substring(1).toLowerCase();
                notificationService.notifyUser(
                        saved.getRequesterId(), "adoption", "Adoption Request " + nice,
                        "Your adoption request has been " + status.toLowerCase() + ".",
                        saved.getId(), "adoption", "/dashboard");
            }
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }
}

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
        return ResponseEntity.ok(adoptionRequestRepository.findByRequesterId(principal.getId()));
    }

    @GetMapping({"/incoming", "/incoming/"})
    public ResponseEntity<?> getIncomingAdoptions(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT ar.*, p.name AS pet_name, p.pet_type, p.breed, p.photo AS pet_photo,
                   COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'User') AS requester_name,
                   u.email AS requester_email
            FROM adoptions_adoptionrequest ar
            INNER JOIN pets_pet p ON ar.pet_id = p.id
            LEFT JOIN accounts_customuser u ON ar.requester_id = u.id
            WHERE p.owner_id = ?
            ORDER BY ar.id DESC
            """, principal.getId());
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
        return ResponseEntity.status(HttpStatus.CREATED).body(adoptionRequestRepository.save(req));
    }

    @PatchMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String status = body.get("status");
        return adoptionRequestRepository.findById(id).map(r -> {
            if (status != null) r.setStatus(status);
            if (body.get("owner_response") != null) r.setOwnerResponse(body.get("owner_response"));
            r.setUpdatedAt(Instant.now().toString());
            return ResponseEntity.ok(adoptionRequestRepository.save(r));
        }).orElse(ResponseEntity.notFound().build());
    }
}

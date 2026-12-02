package com.petplatform.controller;

import com.petplatform.entity.AdoptionRequest;
import com.petplatform.repository.AdoptionRequestRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/adoptions")
public class AdoptionController {

    @Autowired
    private AdoptionRequestRepository adoptionRequestRepository;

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

    @PostMapping({"", "/"})
    public ResponseEntity<?> createAdoption(@RequestBody AdoptionRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) req.setRequesterId(principal.getId());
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

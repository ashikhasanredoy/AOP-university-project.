package com.petplatform.controller;

import com.petplatform.entity.Shelter;
import com.petplatform.repository.ShelterRepository;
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
@RequestMapping("/api/shelters")
public class ShelterController {

    @Autowired
    private ShelterRepository shelterRepository;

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

    @GetMapping({"/{id}", "/{id}/"})
    public ResponseEntity<?> getShelterById(@PathVariable Long id) {
        return shelterRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createShelter(@RequestBody Shelter shelter, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) {
            shelter.setOwnerId(principal.getId());
        }
        shelter.setCreatedAt(Instant.now().toString());
        shelter.setUpdatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(shelterRepository.save(shelter));
    }
}

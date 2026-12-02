package com.petplatform.controller;

import com.petplatform.entity.Complaint;
import com.petplatform.repository.ComplaintRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/complaints")
public class ComplaintController {

    @Autowired
    private ComplaintRepository complaintRepository;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getComplaints() {
        return ResponseEntity.ok(complaintRepository.findAll());
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createComplaint(@RequestBody Complaint complaint, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) complaint.setUserId(principal.getId());
        complaint.setStatus("PENDING");
        complaint.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(complaintRepository.save(complaint));
    }

    @PatchMapping({"/{id}/resolve", "/{id}/resolve/", "/{id}", "/{id}/"})
    public ResponseEntity<?> resolveComplaint(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        return complaintRepository.findById(id).map(c -> {
            c.setStatus("RESOLVED");
            if (body != null && body.get("admin_reply") != null) {
                c.setAdminReply(body.get("admin_reply"));
            }
            return ResponseEntity.ok(complaintRepository.save(c));
        }).orElse(ResponseEntity.notFound().build());
    }
}

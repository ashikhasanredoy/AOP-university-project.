package com.petplatform.controller;

import com.petplatform.repository.ComplaintRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/complaints")
public class ComplaintController {

    @Autowired
    private ComplaintRepository complaintRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getComplaints(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        if ("admin".equalsIgnoreCase(principal.getRole())) {
            return ResponseEntity.ok(complaintRepository.findAll());
        }
        return ResponseEntity.ok(jdbcTemplate.queryForList(
                "SELECT * FROM complaints_complaint WHERE user_id = ? ORDER BY id DESC", principal.getId()));
    }

    @PostMapping(value = {"", "/"}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> createComplaintJson(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        String subject = body.get("subject") != null ? body.get("subject").toString() : "Support Request";
        String description = body.get("description") != null ? body.get("description").toString() : "";
        String category = body.get("category") != null ? body.get("category").toString() : "general";
        String contactEmail = body.get("contact_email") != null ? body.get("contact_email").toString() : (principal != null ? principal.getEmail() : "");
        String contactName = body.get("contact_name") != null ? body.get("contact_name").toString() : (principal != null ? principal.getUsername() : "");
        return saveComplaint(subject, description, category, contactEmail, contactName, null, principal);
    }

    @PostMapping(value = {"", "/"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> createComplaintMultipart(MultipartHttpServletRequest request, @AuthenticationPrincipal UserPrincipal principal) {
        String subject = request.getParameter("subject") != null ? request.getParameter("subject") : "Support Request";
        String description = request.getParameter("description") != null ? request.getParameter("description") : "";
        String category = request.getParameter("category") != null ? request.getParameter("category") : "general";
        String contactEmail = request.getParameter("contact_email") != null ? request.getParameter("contact_email") : (principal != null ? principal.getEmail() : "");
        String contactName = request.getParameter("contact_name") != null ? request.getParameter("contact_name") : (principal != null ? principal.getUsername() : "");
        MultipartFile docFile = request.getFile("document");
        if (docFile == null) docFile = request.getFile("attachment");
        return saveComplaint(subject, description, category, contactEmail, contactName, docFile, principal);
    }

    private ResponseEntity<?> saveComplaint(String subject, String description, String category, String contactEmail, String contactName, MultipartFile docFile, UserPrincipal principal) {
        String docPath = null;
        if (docFile != null && !docFile.isEmpty()) {
            try {
                Path uploadDir = Path.of("uploads/complaints");
                Files.createDirectories(uploadDir);
                String ext = ".bin";
                String orig = docFile.getOriginalFilename();
                if (orig != null && orig.contains(".")) ext = orig.substring(orig.lastIndexOf("."));
                String fileName = "complaint_" + System.currentTimeMillis() + ext;
                Files.write(uploadDir.resolve(fileName), docFile.getBytes());
                docPath = "/uploads/complaints/" + fileName;
            } catch (Exception ignored) {}
        }
        String now = Instant.now().toString();
        Long uid = principal != null ? principal.getId() : null;
        jdbcTemplate.update("""
            INSERT INTO complaints_complaint
            (subject, description, document, status, created_at, updated_at, user_id, admin_reply, category, contact_email, contact_name)
            VALUES (?, ?, ?, 'PENDING', ?, ?, ?, '', ?, ?, ?)
            """, subject, description, docPath, now, now, uid, category, contactEmail != null ? contactEmail : "", contactName != null ? contactName : "");
        Long id = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
        return ResponseEntity.status(HttpStatus.CREATED).body(jdbcTemplate.queryForList("SELECT * FROM complaints_complaint WHERE id = ?", id).get(0));
    }

    @PatchMapping({"/{id}/resolve", "/{id}/resolve/", "/{id}", "/{id}/"})
    public ResponseEntity<?> resolveComplaint(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        return complaintRepository.findById(id).map(c -> {
            c.setStatus(body != null && body.get("status") != null ? body.get("status") : "RESOLVED");
            if (body != null && body.get("admin_reply") != null) {
                c.setAdminReply(body.get("admin_reply"));
            }
            return ResponseEntity.ok(complaintRepository.save(c));
        }).orElse(ResponseEntity.notFound().build());
    }
}

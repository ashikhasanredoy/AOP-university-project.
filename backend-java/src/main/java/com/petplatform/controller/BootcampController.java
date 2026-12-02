package com.petplatform.controller;

import com.petplatform.entity.Bootcamp;
import com.petplatform.repository.BootcampRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/bootcamps")
public class BootcampController {

    @Autowired
    private BootcampRepository bootcampRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping({"/status", "/status/"})
    public ResponseEntity<?> getBootcampStatus() {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT is_enabled, disabled_message FROM bootcamps_bootcampsetting WHERE id = 1");
            if (rows.isEmpty()) {
                return ResponseEntity.ok(Map.of("is_enabled", true, "message", ""));
            }
            int isEnabledInt = ((Number) rows.get(0).getOrDefault("is_enabled", 1)).intValue();
            boolean isEnabled = isEnabledInt == 1;
            String message = (String) rows.get(0).getOrDefault("disabled_message", "All bootcamp events and training workshops are currently paused by administration. Please check back soon!");
            return ResponseEntity.ok(Map.of("is_enabled", isEnabled, "message", message));
        } catch (Exception ex) {
            return ResponseEntity.ok(Map.of("is_enabled", true, "message", ""));
        }
    }

    @GetMapping({"", "/"})
    public ResponseEntity<?> getBootcamps(@RequestParam(value = "all", required = false) String all) {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT is_enabled FROM bootcamps_bootcampsetting WHERE id = 1");
            if (!rows.isEmpty()) {
                int isEnabled = ((Number) rows.get(0).getOrDefault("is_enabled", 1)).intValue();
                if (isEnabled == 0 && !"admin".equalsIgnoreCase(all)) {
                    return ResponseEntity.ok(Collections.emptyList());
                }
            }
        } catch (Exception ignored) {}

        return ResponseEntity.ok(bootcampRepository.findAll());
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createBootcamp(@RequestBody Bootcamp bootcamp) {
        bootcamp.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(bootcampRepository.save(bootcamp));
    }
}

package com.petplatform.controller;

import com.petplatform.entity.User;
import com.petplatform.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping({"/api/admin", "/api/accounts/users", "/accounts/users", "/accounts", "/admin/api"})
public class AdminController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PetRepository petRepository;

    @Autowired
    private ShelterRepository shelterRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private AppointmentRepository appointmentRepository;

    @Autowired
    private ComplaintRepository complaintRepository;

    @Autowired
    private PaymentRepository paymentRepository;

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping({"", "/", "/users", "/users/"})
    public ResponseEntity<?> getAdminUsers(
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "role", required = false) String role,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "page_size", defaultValue = "500") int pageSize) {

        int pageIdx = Math.max(0, page - 1);
        Page<User> result;
        if (search != null && !search.trim().isEmpty()) {
            result = userRepository.searchUsers(search.trim(), PageRequest.of(pageIdx, pageSize));
        } else if (role != null && !role.trim().isEmpty() && !"all".equalsIgnoreCase(role)) {
            result = userRepository.findByRole(role.trim().toLowerCase(), PageRequest.of(pageIdx, pageSize));
        } else {
            result = userRepository.findAll(PageRequest.of(pageIdx, pageSize));
        }

        return ResponseEntity.ok(Map.of(
                "count", result.getTotalElements(),
                "total_pages", result.getTotalPages(),
                "current_page", page,
                "results", result.getContent()
        ));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @RequestMapping(value = {"/users/{id}", "/users/{id}/"}, method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<?> updateUserRoleOrStatus(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return userRepository.findById(id).map(u -> {
            if (body.get("role") != null) u.setRole((String) body.get("role"));
            if (body.get("is_active") != null) u.setIsActive((Boolean) body.get("is_active"));
            if (body.get("is_staff") != null) u.setIsStaff((Boolean) body.get("is_staff"));
            if (body.get("first_name") != null) u.setFirstName((String) body.get("first_name"));
            if (body.get("last_name") != null) u.setLastName((String) body.get("last_name"));
            if (body.get("email") != null) u.setEmail((String) body.get("email"));
            if (body.get("phone") != null) u.setPhone((String) body.get("phone"));
            return ResponseEntity.ok(userRepository.save(u));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping({"/users/{id}", "/users/{id}/"})
    public ResponseEntity<?> deleteUser(@PathVariable Long id) {
        if (userRepository.existsById(id)) {
            userRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("message", "User deleted successfully"));
        }
        return ResponseEntity.notFound().build();
    }

    @GetMapping({"/analytics", "/analytics/", "/dashboard/analytics-data", "/dashboard/analytics-data/", "/realtime-stats", "/realtime-stats/"})
    public ResponseEntity<?> getRealtimeStats() {
        long totalUsers = userRepository.count();
        long totalDoctors = userRepository.countByRole("doctor");
        long totalPets = petRepository.count();
        long totalShelters = shelterRepository.count();
        long totalOrders = orderRepository.count();
        long totalAppointments = appointmentRepository.count();
        long pendingComplaints = complaintRepository.countByStatus("PENDING");
        long verifiedShelters = shelterRepository.countByIsVerified(true);

        Map<String, Object> stats = new HashMap<>();
        stats.put("total_users", totalUsers);
        stats.put("total_doctors", totalDoctors);
        stats.put("total_vets", totalDoctors);
        stats.put("total_pets", totalPets);
        stats.put("total_shelters", totalShelters);
        stats.put("total_orders", totalOrders);
        stats.put("total_appointments", totalAppointments);
        stats.put("pending_complaints", pendingComplaints);
        stats.put("verified_shelters", verifiedShelters);

        Map<String, Object> overview = new HashMap<>(stats);
        overview.put("database", "SQLite 3");
        overview.put("status", "HEALTHY");

        return ResponseEntity.ok(Map.of(
                "success", true,
                "overview", overview,
                "stats", stats
        ));
    }
}

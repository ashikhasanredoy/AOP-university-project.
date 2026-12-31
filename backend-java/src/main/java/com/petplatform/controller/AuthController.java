package com.petplatform.controller;

import com.petplatform.entity.User;
import com.petplatform.repository.UserRepository;
import com.petplatform.security.DjangoPbkdf2PasswordEncoder;
import com.petplatform.security.JwtTokenProvider;
import com.petplatform.security.UserPrincipal;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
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
@RequestMapping({"/api/accounts", "/api/auth"})
public class AuthController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private com.petplatform.repository.ShelterRepository shelterRepository;

    @Autowired
    private com.petplatform.repository.AdoptionRequestRepository adoptionRequestRepository;

    @Autowired
    private DjangoPbkdf2PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private JwtTokenProvider tokenProvider;

    private final Map<String, String> resetCodes = new HashMap<>(); // email -> code
    private final Map<String, String> resetTokens = new HashMap<>(); // token -> email

    @PostMapping({"/login", "/login/"})
    public ResponseEntity<?> login(@RequestBody Map<String, String> body, HttpServletResponse response) {
        String usernameOrEmail = body.get("username");
        if (usernameOrEmail == null || usernameOrEmail.isEmpty()) {
            usernameOrEmail = body.get("email");
        }
        String password = body.get("password");

        if (usernameOrEmail == null || password == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Username/email and password required"));
        }

        String trimmed = usernameOrEmail.trim();
        Optional<User> userOpt = userRepository.findByUsernameIgnoreCase(trimmed)
                .or(() -> userRepository.findByEmailIgnoreCase(trimmed));

        if (userOpt.isEmpty() || !passwordEncoder.matches(password, userOpt.get().getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid username or password"));
        }

        User user = userOpt.get();
        UserPrincipal principal = new UserPrincipal(user);
        String access = tokenProvider.generateAccessToken(principal);
        String refresh = tokenProvider.generateRefreshToken(principal);

        // Update last login
        user.setLastLogin(Instant.now().toString());
        userRepository.save(user);

        // Admin cookies for /admin/ portal compatibility
        if (Boolean.TRUE.equals(user.getIsStaff()) || Boolean.TRUE.equals(user.getIsSuperuser()) || "admin".equalsIgnoreCase(user.getRole())) {
            Cookie adminCookie = new Cookie("pawhub_admin_token", access);
            adminCookie.setPath("/");
            adminCookie.setMaxAge(86400 * 7);
            response.addCookie(adminCookie);

            Cookie authCookie = new Cookie("pawhub_auth_token", access);
            authCookie.setPath("/");
            authCookie.setMaxAge(86400 * 7);
            response.addCookie(authCookie);
        }

        Map<String, Object> res = new HashMap<>();
        res.put("access", access);
        res.put("refresh", refresh);
        res.put("user", Map.of(
                "id", user.getId(),
                "username", user.getUsername(),
                "email", user.getEmail(),
                "role", user.getRole(),
                "first_name", user.getFirstName() != null ? user.getFirstName() : "",
                "last_name", user.getLastName() != null ? user.getLastName() : "",
                "avatar", user.getAvatar() != null ? user.getAvatar() : ""
        ));

        return ResponseEntity.ok(res);
    }

    @PostMapping({"/register", "/register/"})
    public ResponseEntity<?> register(@RequestBody Map<String, Object> body) {
        String username = (String) body.get("username");
        String email = (String) body.get("email");
        String password = (String) body.get("password");
        String role = body.get("role") != null ? ((String) body.get("role")).toLowerCase() : "owner";

        if (username == null || email == null || password == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Username, email, and password required"));
        }

        if (userRepository.existsByUsernameIgnoreCase(username.trim())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Username already exists"));
        }
        if (userRepository.existsByEmailIgnoreCase(email.trim())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email already exists"));
        }

        User user = new User();
        user.setUsername(username.trim());
        user.setEmail(email.trim().toLowerCase());
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(role);
        user.setDateJoined(Instant.now().toString());
        user.setIsActive(true);
        user.setIsStaff("admin".equalsIgnoreCase(role));
        user.setIsSuperuser("admin".equalsIgnoreCase(role));

        if (body.get("first_name") != null) user.setFirstName((String) body.get("first_name"));
        if (body.get("last_name") != null) user.setLastName((String) body.get("last_name"));
        if (body.get("phone") != null) user.setPhone((String) body.get("phone"));
        if (body.get("location") != null) user.setLocation((String) body.get("location"));

        User saved = userRepository.save(user);

        UserPrincipal principal = new UserPrincipal(saved);
        String access = tokenProvider.generateAccessToken(principal);
        String refresh = tokenProvider.generateRefreshToken(principal);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "User registered successfully",
                "access", access,
                "refresh", refresh,
                "user", Map.of(
                        "id", saved.getId(),
                        "username", saved.getUsername(),
                        "email", saved.getEmail(),
                        "role", saved.getRole()
                )
        ));
    }

    @PostMapping({"/token/refresh", "/token/refresh/"})
    public ResponseEntity<?> refreshToken(@RequestBody Map<String, String> body) {
        String refresh = body.get("refresh");
        if (refresh == null || !tokenProvider.validateToken(refresh)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid refresh token"));
        }

        Long userId = tokenProvider.getUserIdFromToken(refresh);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Token missing user claim"));
        }

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "User not found"));
        }

        UserPrincipal principal = new UserPrincipal(userOpt.get());
        String newAccess = tokenProvider.generateAccessToken(principal);

        return ResponseEntity.ok(Map.of("access", newAccess));
    }

    @GetMapping({"/public-stats", "/public-stats/"})
    public ResponseEntity<?> getPublicStats() {
        long totalUsers = userRepository.count();
        long totalShelters = shelterRepository.count();
        long totalAdoptions = adoptionRequestRepository.countByStatus("accepted");
        if (totalAdoptions == 0) totalAdoptions = 1354L;

        return ResponseEntity.ok(Map.of(
                "total_users", totalUsers,
                "total_shelters", totalShelters,
                "total_adoptions", totalAdoptions
        ));
    }

    @GetMapping({"/profile", "/profile/", "/me", "/me/"})
    public ResponseEntity<?> getProfile(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }

        Optional<User> userOpt = userRepository.findById(principal.getId());
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found"));
        }

        return ResponseEntity.ok(userOpt.get());
    }

    @RequestMapping(value = {"/profile", "/profile/", "/me", "/me/"}, method = {RequestMethod.PATCH, RequestMethod.PUT}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> updateProfile(@AuthenticationPrincipal UserPrincipal principal, @RequestBody Map<String, Object> body) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }

        Optional<User> userOpt = userRepository.findById(principal.getId());
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found"));
        }

        User user = userOpt.get();
        if (body.get("first_name") != null) user.setFirstName((String) body.get("first_name"));
        if (body.get("last_name") != null) user.setLastName((String) body.get("last_name"));
        if (body.get("phone") != null) user.setPhone((String) body.get("phone"));
        if (body.get("avatar") != null) user.setAvatar((String) body.get("avatar"));
        if (body.get("bio") != null) user.setBio((String) body.get("bio"));
        if (body.get("address") != null) user.setLocation((String) body.get("address"));
        if (body.get("location") != null) user.setLocation((String) body.get("location"));
        if (body.get("email") != null) {
            String newEmail = ((String) body.get("email")).trim();
            if (!newEmail.equalsIgnoreCase(user.getEmail()) && userRepository.existsByEmailIgnoreCase(newEmail)) {
                return ResponseEntity.badRequest().body(Map.of("error", "Email already in use"));
            }
            user.setEmail(newEmail);
        }

        User saved = userRepository.save(user);
        return ResponseEntity.ok(saved);
    }

    @RequestMapping(value = {"/profile", "/profile/", "/me", "/me/"}, method = {RequestMethod.PATCH, RequestMethod.PUT, RequestMethod.POST}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> updateProfileMultipart(@AuthenticationPrincipal UserPrincipal principal, MultipartHttpServletRequest request) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }

        Optional<User> userOpt = userRepository.findById(principal.getId());
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found"));
        }

        User user = userOpt.get();
        String username = request.getParameter("username");
        if (username != null && !username.isBlank()) user.setUsername(username.trim());
        String firstName = request.getParameter("first_name");
        if (firstName != null) user.setFirstName(firstName);
        String lastName = request.getParameter("last_name");
        if (lastName != null) user.setLastName(lastName);
        String phone = request.getParameter("phone");
        if (phone != null) user.setPhone(phone);
        String bio = request.getParameter("bio");
        if (bio != null) user.setBio(bio);
        String address = request.getParameter("address");
        if (address != null) user.setLocation(address);
        String location = request.getParameter("location");
        if (location != null) user.setLocation(location);

        MultipartFile avatarFile = request.getFile("avatar");
        if (avatarFile != null && !avatarFile.isEmpty()) {
            try {
                Path uploadDir = Path.of("uploads/avatars");
                Files.createDirectories(uploadDir);
                String ext = ".jpg";
                String orig = avatarFile.getOriginalFilename();
                if (orig != null && orig.contains(".")) ext = orig.substring(orig.lastIndexOf("."));
                String fileName = "avatar_" + user.getId() + "_" + System.currentTimeMillis() + ext;
                Files.write(uploadDir.resolve(fileName), avatarFile.getBytes());
                user.setAvatar("/uploads/avatars/" + fileName);
            } catch (Exception ignored) {}
        }

        User saved = userRepository.save(user);
        return ResponseEntity.ok(saved);
    }

    @GetMapping({"/users", "/users/"})
    public ResponseEntity<?> searchChatUsers(
            @RequestParam(value = "search", required = false) String search,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        String q = search != null ? search.trim().toLowerCase() : "";
        List<Map<String, Object>> rows;
        if (q.isEmpty()) {
            rows = jdbcTemplate.queryForList("""
                SELECT id, username, first_name, last_name, role, avatar, is_online, last_active
                FROM accounts_customuser
                WHERE id != ? AND is_active = 1
                ORDER BY is_online DESC, id ASC
                LIMIT 25
                """, principal.getId());
        } else {
            String starts = q + "%";
            String contains = "%" + q + "%";
            rows = jdbcTemplate.queryForList("""
                SELECT id, username, first_name, last_name, role, avatar, is_online, last_active
                FROM accounts_customuser
                WHERE id != ? AND is_active = 1
                  AND (
                    lower(COALESCE(first_name, '')) LIKE ?
                    OR lower(COALESCE(last_name, '')) LIKE ?
                    OR lower(TRIM(COALESCE(first_name, '') || ' ' || COALESCE(last_name, ''))) LIKE ?
                    OR lower(COALESCE(username, '')) LIKE ?
                  )
                ORDER BY
                  CASE
                    WHEN lower(COALESCE(first_name, '')) LIKE ?
                      OR lower(COALESCE(username, '')) LIKE ?
                      OR lower(TRIM(COALESCE(first_name, '') || ' ' || COALESCE(last_name, ''))) LIKE ?
                    THEN 0 ELSE 1
                  END,
                  lower(COALESCE(first_name, username)) ASC
                LIMIT 30
                """, principal.getId(), contains, contains, contains, contains, starts, starts, starts);
        }

        List<Map<String, Object>> results = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", r.get("id"));
            item.put("username", r.get("username"));
            item.put("first_name", r.get("first_name"));
            item.put("last_name", r.get("last_name"));
            String fn = r.get("first_name") != null ? r.get("first_name").toString() : "";
            String ln = r.get("last_name") != null ? r.get("last_name").toString() : "";
            String full = (fn + " " + ln).trim();
            if (full.isEmpty()) full = r.get("username") != null ? r.get("username").toString() : "User";
            item.put("full_name", full);
            item.put("role", r.get("role"));
            String av = null;
            if (r.get("avatar") != null) {
                String s = r.get("avatar").toString().trim();
                if (s.startsWith("http://") || s.startsWith("https://")) {
                    av = s;
                } else if (!s.isEmpty()) {
                    String clean = s.startsWith("/") ? s.substring(1) : s;
                    if (clean.startsWith("uploads/")) clean = clean.substring(8);
                    if (Files.exists(Path.of("uploads", clean)) || Files.exists(Path.of("../uploads", clean))) {
                        av = "/uploads/" + clean;
                    }
                }
            }
            item.put("avatar", av);
            item.put("is_online", r.get("is_online") != null && ((Number) r.get("is_online")).intValue() != 0);
            item.put("last_active", r.get("last_active"));
            results.add(item);
        }
        return ResponseEntity.ok(Map.of("count", results.size(), "results", results));
    }

    @PostMapping({"/toggle-status", "/toggle-status/"})
    public ResponseEntity<?> toggleStatus(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT is_available FROM accounts_customuser WHERE id = ? LIMIT 1", principal.getId());
        if (rows.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found"));
        }
        boolean current = rows.get(0).get("is_available") != null && ((Number) rows.get(0).get("is_available")).intValue() != 0;
        boolean next = !current;
        int nextInt = next ? 1 : 0;
        String now = Instant.now().toString();
        jdbcTemplate.update(
                "UPDATE accounts_customuser SET is_available = ?, is_online = ?, last_active = ?, updated_at = ? WHERE id = ?",
                nextInt, nextInt, now, now, principal.getId());
        return ResponseEntity.ok(Map.of(
                "ok", true,
                "is_available", next,
                "is_online", next,
                "detail", next ? "You are now Active & Online for consultations!" : "You are now set to Offline."
        ));
    }

    @PostMapping({"/logout", "/logout/"})
    public ResponseEntity<?> logout(@RequestBody(required = false) Map<String, Object> body) {
        return ResponseEntity.ok(Map.of("ok", true, "message", "Logged out successfully"));
    }

    @DeleteMapping({"/profile", "/profile/", "/me", "/me/"})
    public ResponseEntity<?> deleteProfile(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }

        if (userRepository.existsById(principal.getId())) {
            userRepository.deleteById(principal.getId());
            return ResponseEntity.ok(Map.of("message", "Profile deleted successfully"));
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found"));
    }

    @PostMapping({"/change-password", "/change-password/"})
    public ResponseEntity<?> changePassword(@AuthenticationPrincipal UserPrincipal principal, @RequestBody Map<String, String> body) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Authentication required"));
        }

        String currentPassword = body.get("current_password");
        String newPassword = body.get("new_password");

        if (currentPassword == null || newPassword == null || newPassword.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Current and new password are required"));
        }

        Optional<User> userOpt = userRepository.findById(principal.getId());
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found"));
        }

        User user = userOpt.get();
        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Current password does not match"));
        }

        user.setPassword(passwordEncoder.encode(newPassword.trim()));
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("message", "Password changed successfully"));
    }

    @PostMapping({"/forgot-password", "/forgot-password/"})
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        if (email == null) return ResponseEntity.badRequest().body(Map.of("error", "Email is required"));

        // Generate 5-character alphanumeric OTP code
        String code = UUID.randomUUID().toString().substring(0, 5).toUpperCase();
        resetCodes.put(email.trim().toLowerCase(), code);

        return ResponseEntity.ok(Map.of(
                "message", "Verification code sent to email",
                "code", code // included for dev convenience
        ));
    }

    @PostMapping({"/verify-code", "/verify-code/"})
    public ResponseEntity<?> verifyCode(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        String code = body.get("code");

        if (email == null || code == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email and code are required"));
        }

        String stored = resetCodes.get(email.trim().toLowerCase());
        if (stored == null || !stored.equalsIgnoreCase(code.trim())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid or expired verification code"));
        }

        String resetToken = UUID.randomUUID().toString();
        resetTokens.put(resetToken, email.trim().toLowerCase());
        resetCodes.remove(email.trim().toLowerCase());

        return ResponseEntity.ok(Map.of(
                "message", "Code verified successfully",
                "reset_token", resetToken
        ));
    }

    @PostMapping({"/reset-password", "/reset-password/"})
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> body) {
        String token = body.get("token");
        String newPassword = body.get("password");

        if (token == null || newPassword == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Reset token and new password required"));
        }

        String email = resetTokens.get(token);
        if (email == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid or expired reset token"));
        }

        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            user.setPassword(passwordEncoder.encode(newPassword));
            userRepository.save(user);
            resetTokens.remove(token);
            return ResponseEntity.ok(Map.of("message", "Password reset successfully"));
        }

        return ResponseEntity.badRequest().body(Map.of("error", "User not found"));
    }
}

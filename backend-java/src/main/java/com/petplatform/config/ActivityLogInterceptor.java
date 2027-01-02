package com.petplatform.config;

import com.petplatform.entity.User;
import com.petplatform.repository.UserRepository;
import com.petplatform.security.JwtTokenProvider;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Optional;

/**
 * Automatically records user and admin mutations (and dataset exports) into core_activitylog.
 */
@Component
public class ActivityLogInterceptor implements HandlerInterceptor {

    private final JdbcTemplate jdbcTemplate;
    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;

    public ActivityLogInterceptor(JdbcTemplate jdbcTemplate,
                                  UserRepository userRepository,
                                  JwtTokenProvider jwtTokenProvider) {
        this.jdbcTemplate = jdbcTemplate;
        this.userRepository = userRepository;
        this.jwtTokenProvider = jwtTokenProvider;
    }

    @Override
    public void afterCompletion(HttpServletRequest request,
                                HttpServletResponse response,
                                Object handler,
                                Exception ex) {
        try {
            String method = request.getMethod();
            String uri = request.getRequestURI();
            if (uri == null) return;

            // Skip static resources and websockets
            if (uri.startsWith("/static/") || uri.startsWith("/media/") || uri.startsWith("/uploads/")
                    || uri.startsWith("/ws/") || uri.startsWith("/error")) {
                return;
            }

            boolean isMutation = "POST".equalsIgnoreCase(method)
                    || "PUT".equalsIgnoreCase(method)
                    || "PATCH".equalsIgnoreCase(method)
                    || "DELETE".equalsIgnoreCase(method);
            boolean isExport = "GET".equalsIgnoreCase(method) && uri.startsWith("/admin/export-dataset");
            boolean isLogout = "GET".equalsIgnoreCase(method) && uri.startsWith("/admin/logout");

            if (!isMutation && !isExport && !isLogout) {
                return;
            }

            int status = response != null ? response.getStatus() : 200;
            // Skip failed/unauthorized requests (except failed logins which are useful to track? keep 2xx/3xx)
            if (status >= 400 && !uri.contains("login")) {
                return;
            }

            ActorInfo actor = resolveActor(request, uri);
            if (actor == null) {
                return;
            }

            String category = inferCategory(uri, request);
            String action = inferAction(method, uri, status);
            String targetType = category;
            String targetId = extractTargetId(uri);
            String description = buildDescription(actor, action, category, uri, request, status);

            String ip = request.getHeader("X-Forwarded-For");
            if (ip == null || ip.isBlank()) {
                ip = request.getRemoteAddr();
            } else if (ip.contains(",")) {
                ip = ip.split(",")[0].trim();
            }
            String ua = request.getHeader("User-Agent");
            if (ua == null) ua = "";
            if (ua.length() > 240) ua = ua.substring(0, 240);

            String extraJson = String.format("{\"method\":\"%s\",\"path\":\"%s\",\"status\":%d}",
                    safeJson(method), safeJson(uri), status);
            String ts = OffsetDateTime.now().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);

            jdbcTemplate.update(
                    "INSERT INTO core_activitylog (username, user_email, role, category, action, description, target_type, target_id, target_repr, ip_address, user_agent, extra_data, timestamp, user_id) "
                            + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    actor.username,
                    actor.email,
                    actor.role,
                    category,
                    action,
                    description,
                    targetType,
                    targetId,
                    uri,
                    ip,
                    ua,
                    extraJson,
                    ts,
                    actor.userId
            );
        } catch (Exception ignored) {
            // Activity logging must never break primary request handling
        }
    }

    private ActorInfo resolveActor(HttpServletRequest request, String uri) {
        // 1. Authenticated Spring Security principal (JWT API calls from Owner/Seller/Doctor/Shelter/Admin)
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getName() != null
                && !"anonymousUser".equalsIgnoreCase(auth.getName())) {
            Optional<User> opt = userRepository.findByUsername(auth.getName());
            if (opt.isPresent()) {
                User u = opt.get();
                return new ActorInfo(u.getId(), u.getUsername(), u.getEmail() != null ? u.getEmail() : "",
                        u.getRole() != null ? u.getRole().toLowerCase() : "owner");
            }
        }

        // 2. Bearer token header directly (in case SecurityContext already cleared)
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            ActorInfo fromJwt = actorFromJwt(authHeader.substring(7).trim());
            if (fromJwt != null) return fromJwt;
        }

        // 3. Admin session cookie (pawhub_admin_token / access_token)
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie c : cookies) {
                if ("pawhub_admin_token".equals(c.getName()) || "admin_token".equals(c.getName()) || "access_token".equals(c.getName())) {
                    ActorInfo fromJwt = actorFromJwt(c.getValue());
                    if (fromJwt != null) return fromJwt;
                }
            }
            for (Cookie c : cookies) {
                if ("admin_user".equals(c.getName()) && c.getValue() != null && !c.getValue().isBlank()) {
                    Optional<User> opt = userRepository.findByUsername(c.getValue().trim());
                    if (opt.isPresent()) {
                        User u = opt.get();
                        return new ActorInfo(u.getId(), u.getUsername(), u.getEmail() != null ? u.getEmail() : "",
                                u.getRole() != null ? u.getRole().toLowerCase() : "admin");
                    }
                    return new ActorInfo(null, c.getValue().trim(), "", "admin");
                }
            }
        }

        // 4. Token query param (e.g. /admin/export-dataset/?token=...)
        String qTok = request.getParameter("token");
        if (qTok != null && !qTok.isBlank()) {
            ActorInfo fromJwt = actorFromJwt(qTok.trim());
            if (fromJwt != null) return fromJwt;
        }

        // 5. Login / Register form params
        if (uri.contains("login") || uri.contains("register")) {
            String uname = request.getParameter("username");
            if (uname == null || uname.isBlank()) uname = request.getParameter("email");
            if (uname != null && !uname.isBlank()) {
                Optional<User> opt = userRepository.findByUsername(uname.trim());
                if (opt.isEmpty()) opt = userRepository.findByEmail(uname.trim());
                if (opt.isPresent()) {
                    User u = opt.get();
                    return new ActorInfo(u.getId(), u.getUsername(), u.getEmail() != null ? u.getEmail() : "",
                            u.getRole() != null ? u.getRole().toLowerCase() : "owner");
                }
                return new ActorInfo(null, uname.trim(), "", uri.startsWith("/admin/") ? "admin" : "owner");
            }
        }

        // 6. Admin portal fallback when logged in via admin panel
        if (uri.startsWith("/admin/")) {
            return new ActorInfo(null, "admin", "admin@pawhub.com", "admin");
        }

        return null;
    }

    private ActorInfo actorFromJwt(String token) {
        if (token == null || token.isBlank()) return null;
        try {
            if (!jwtTokenProvider.validateToken(token)) return null;
            String username = jwtTokenProvider.getUsernameFromToken(token);
            if (username == null || username.isBlank()) return null;
            Optional<User> opt = userRepository.findByUsername(username);
            if (opt.isPresent()) {
                User u = opt.get();
                return new ActorInfo(u.getId(), u.getUsername(), u.getEmail() != null ? u.getEmail() : "",
                        u.getRole() != null ? u.getRole().toLowerCase() : "owner");
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private String inferCategory(String uri, HttpServletRequest request) {
        String u = uri.toLowerCase();
        if (u.contains("/export-dataset")) {
            String mod = request.getParameter("module");
            return mod != null && !mod.isBlank() ? mod.toLowerCase() : "admin";
        }
        if (u.contains("login") || u.contains("logout") || u.contains("register") || u.contains("token")) return "auth";
        if (u.contains("profile") || u.contains("password")) return "profile";
        if (u.contains("adoption")) return "adoption";
        if (u.contains("appointment") || u.contains("prescription") || u.contains("emergency") || u.contains("/vet/") || u.contains("doctor")) return "vet";
        if (u.contains("booking")) return "booking";
        if (u.contains("bootcamp")) return "bootcamp";
        if (u.contains("shelter")) return "shelter";
        if (u.contains("payment")) return "payment";
        if (u.contains("product") || u.contains("order") || u.contains("cart") || u.contains("coupon") || u.contains("flash")) return "product";
        if (u.contains("complaint")) return "complaint";
        if (u.contains("notification") || u.contains("broadcast")) return "notification";
        if (u.contains("review")) return "review";
        if (u.contains("pet") || u.contains("vaccin") || u.contains("health")) return "pet";
        if (u.startsWith("/admin/")) return "admin";
        return "other";
    }

    private String inferAction(String method, String uri, int status) {
        String u = uri.toLowerCase();
        if (u.contains("/export-dataset")) return "exported";
        if (u.contains("login")) return status >= 400 ? "login_failed" : "login";
        if (u.contains("logout")) return "logout";
        if (u.contains("register")) return "register";
        if (u.contains("cancel")) return "cancelled";
        if (u.contains("delete") || "DELETE".equalsIgnoreCase(method)) return "deleted";
        if (u.contains("status") || u.contains("toggle") || u.contains("verify") || u.contains("approve") || u.contains("reject")) return "status_changed";
        if ("PUT".equalsIgnoreCase(method) || "PATCH".equalsIgnoreCase(method) || u.contains("edit") || u.contains("update") || u.contains("change")) return "updated";
        return "created";
    }

    private String extractTargetId(String uri) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("/(\\d+)(?:/|$)").matcher(uri);
        String last = "";
        while (m.find()) last = m.group(1);
        return last;
    }

    private String buildDescription(ActorInfo actor, String action, String category, String uri, HttpServletRequest request, int status) {
        if ("login".equals(action)) return actor.username + " logged in as " + actor.role;
        if ("login_failed".equals(action)) return "Failed login attempt for " + actor.username;
        if ("logout".equals(action)) return actor.username + " logged out";
        if ("register".equals(action)) return actor.username + " registered as " + actor.role;
        if ("exported".equals(action)) {
            String fmt = request.getParameter("format") != null ? request.getParameter("format").toUpperCase() : "CSV";
            return actor.username + " exported " + category + " dataset (" + fmt + ")";
        }
        String targetId = extractTargetId(uri);
        String suffix = targetId.isEmpty() ? "" : " #" + targetId;
        return actor.username + " (" + actor.role + ") " + action.replace("_", " ") + " " + category + suffix;
    }

    private String safeJson(String s) {
        return s == null ? "" : s.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private record ActorInfo(Long userId, String username, String email, String role) {}
}

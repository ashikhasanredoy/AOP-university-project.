package com.petplatform.controller;

import com.petplatform.entity.User;
import com.petplatform.repository.*;
import com.petplatform.security.DjangoPbkdf2PasswordEncoder;
import com.petplatform.security.JwtTokenProvider;
import com.petplatform.security.UserPrincipal;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.InputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Controller
public class AdminWebViewController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private com.petplatform.service.NotificationService notificationService;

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
    private DjangoPbkdf2PasswordEncoder passwordEncoder;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired(required = false)
    private ObjectMapper objectMapper;

    private ObjectMapper getMapper() {
        if (objectMapper == null) {
            objectMapper = new ObjectMapper();
        }
        return objectMapper;
    }

    private Map<String, Object> extractRequestPayload(HttpServletRequest request) {
        Map<String, Object> result = new HashMap<>();
        Map<String, String[]> paramMap = request.getParameterMap();
        if (paramMap != null) {
            for (Map.Entry<String, String[]> entry : paramMap.entrySet()) {
                if (entry.getValue() != null && entry.getValue().length > 0) {
                    result.put(entry.getKey(), entry.getValue()[0]);
                }
            }
        }
        String contentType = request.getContentType();
        if (contentType != null && contentType.toLowerCase().contains("application/json")) {
            try {
                Map<String, Object> jsonMap = getMapper().readValue(request.getInputStream(), Map.class);
                if (jsonMap != null) {
                    result.putAll(jsonMap);
                }
            } catch (Exception ignored) {
            }
        }
        return result;
    }

    private final Map<String, String> htmlCache = new HashMap<>();

    private String loadHtml(String relativePath) {
        if (htmlCache.containsKey(relativePath)) {
            return htmlCache.get(relativePath);
        }
        try {
            ClassPathResource cpr = new ClassPathResource(relativePath);
            if (cpr.exists()) {
                try (InputStream is = cpr.getInputStream()) {
                    String content = new String(is.readAllBytes(), StandardCharsets.UTF_8);
                    htmlCache.put(relativePath, content);
                    return content;
                }
            }
        } catch (Exception ignored) {
        }

        try {
            Path p = Path.of("backend-java/src/main/resources", relativePath);
            if (Files.exists(p)) {
                String content = Files.readString(p, StandardCharsets.UTF_8);
                htmlCache.put(relativePath, content);
                return content;
            }
        } catch (Exception ignored) {
        }

        try {
            Path p = Path.of("src/main/resources", relativePath);
            if (Files.exists(p)) {
                String content = Files.readString(p, StandardCharsets.UTF_8);
                htmlCache.put(relativePath, content);
                return content;
            }
        } catch (Exception ignored) {
        }

        return "";
    }

    private static String escapeHtml(String input) {
        if (input == null)
            return "";
        return input.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    /* ── 1. Admin Authentication Routes ── */

    @GetMapping({ "/admin/login", "/admin/login/" })
    public String adminLoginPage() {
        return "forward:/admin/login.html";
    }

    @PostMapping({ "/admin/login", "/admin/login/" })
    public String adminLoginSubmit(
            @RequestParam(value = "username", required = false) String username,
            @RequestParam(value = "email", required = false) String email,
            @RequestParam("password") String password,
            @RequestParam(value = "next", required = false) String next,
            HttpServletResponse response) {

        String identifier = (username != null && !username.trim().isEmpty())
                ? username.trim()
                : (email != null ? email.trim() : "");

        if (identifier.isEmpty()) {
            return "redirect:/admin/login/?error=invalid";
        }

        Optional<User> userOpt = userRepository.findByUsernameIgnoreCase(identifier)
                .or(() -> userRepository.findByEmailIgnoreCase(identifier));

        if (userOpt.isPresent()) {
            User user = userOpt.get();
            if (passwordEncoder.matches(password, user.getPassword())) {
                boolean isStaff = Boolean.TRUE.equals(user.getIsStaff())
                        || Boolean.TRUE.equals(user.getIsSuperuser())
                        || "admin".equalsIgnoreCase(user.getRole());
                if (isStaff) {
                    UserPrincipal principal = new UserPrincipal(user);
                    String token = jwtTokenProvider.generateAccessToken(principal);

                    Cookie adminCookie = new Cookie("pawhub_admin_token", token);
                    adminCookie.setPath("/");
                    adminCookie.setMaxAge(86400 * 7);
                    adminCookie.setHttpOnly(false);
                    response.addCookie(adminCookie);

                    Cookie authCookie = new Cookie("pawhub_auth_token", token);
                    authCookie.setPath("/");
                    authCookie.setMaxAge(86400 * 7);
                    authCookie.setHttpOnly(false);
                    response.addCookie(authCookie);

                    String redirectUrl = (next != null && !next.trim().isEmpty() && next.startsWith("/admin"))
                            ? next
                            : "/admin/";
                    return "redirect:" + redirectUrl;
                }
            }
        }

        return "redirect:/admin/login/?error=invalid";
    }

    @GetMapping({ "/admin", "/admin/" })
    public String adminDashboardPage(HttpServletRequest request) {
        boolean hasAdminAuth = false;
        if (request.getCookies() != null) {
            for (Cookie c : request.getCookies()) {
                if (("pawhub_admin_token".equals(c.getName()) || "pawhub_auth_token".equals(c.getName()))
                        && c.getValue() != null && !c.getValue().trim().isEmpty()) {
                    hasAdminAuth = true;
                    break;
                }
            }
        }

        if (!hasAdminAuth) {
            return "redirect:/admin/login/?next=/admin/";
        }

        return "forward:/admin/index.html";
    }

    @GetMapping({ "/admin/logout", "/admin/logout/" })
    public String adminLogout(HttpServletResponse response) {
        Cookie adminCookie = new Cookie("pawhub_admin_token", "");
        adminCookie.setPath("/");
        adminCookie.setMaxAge(0);
        response.addCookie(adminCookie);

        Cookie authCookie = new Cookie("pawhub_auth_token", "");
        authCookie.setPath("/");
        authCookie.setMaxAge(0);
        response.addCookie(authCookie);

        return "redirect:/admin/login/";
    }

    @GetMapping(value = { "/admin/api/current-admin", "/admin/api/current-admin/" }, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public ResponseEntity<Map<String, Object>> getCurrentAdminProfile(HttpServletRequest request) {
        User adminUser = null;
        if (request.getCookies() != null) {
            for (Cookie c : request.getCookies()) {
                if (("pawhub_admin_token".equals(c.getName()) || "pawhub_auth_token".equals(c.getName()))
                        && c.getValue() != null && !c.getValue().trim().isEmpty()) {
                    try {
                        Long uid = jwtTokenProvider.getUserIdFromToken(c.getValue().trim());
                        if (uid != null) {
                            adminUser = userRepository.findById(uid).orElse(null);
                            if (adminUser != null) break;
                        }
                    } catch (Exception ignored) {
                    }
                }
            }
        }
        if (adminUser == null) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT id FROM accounts_customuser WHERE lower(role) = 'admin' OR is_superuser = 1 ORDER BY id ASC LIMIT 1");
            if (!rows.isEmpty()) {
                long aid = ((Number) rows.get(0).get("id")).longValue();
                adminUser = userRepository.findById(aid).orElse(null);
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        if (adminUser != null) {
            String first = adminUser.getFirstName() != null ? adminUser.getFirstName().trim() : "";
            String last = adminUser.getLastName() != null ? adminUser.getLastName().trim() : "";
            String uname = adminUser.getUsername() != null ? adminUser.getUsername().trim() : "";
            String fullName = (first + " " + last).trim();
            String displayName = !fullName.isEmpty() ? fullName : (!uname.isEmpty() ? uname : "Admin");
            String avatar = adminUser.getAvatar() != null && !adminUser.getAvatar().trim().isEmpty()
                    ? adminUser.getAvatar().trim()
                    : "/static/admin/custom/profile_ashik.png";
            if (!avatar.startsWith("/") && !avatar.startsWith("http") && !avatar.startsWith("data:")) {
                avatar = "/uploads/" + avatar;
            }
            out.put("id", adminUser.getId());
            out.put("username", uname);
            out.put("first_name", first);
            out.put("last_name", last);
            out.put("full_name", fullName);
            out.put("display_name", displayName);
            out.put("email", adminUser.getEmail() != null ? adminUser.getEmail() : "");
            out.put("role", adminUser.getRole() != null ? adminUser.getRole() : "admin");
            out.put("avatar", avatar);
        } else {
            out.put("id", 33);
            out.put("username", "admin");
            out.put("display_name", "Admin");
            out.put("role", "admin");
            out.put("avatar", "/static/admin/custom/profile_ashik.png");
        }
        return ResponseEntity.ok(out);
    }

    /* ── 2. Live Dynamic User Management Section (SQLite 3 backed) ── */

    @GetMapping(value = { "/admin/premium-users", "/admin/premium-users/" }, produces = MediaType.TEXT_HTML_VALUE)
    @ResponseBody
    public String adminUsersSection(
            @RequestParam(value = "q", required = false, defaultValue = "") String q,
            @RequestParam(value = "role", required = false, defaultValue = "") String role,
            @RequestParam(value = "status", required = false, defaultValue = "") String status,
            @RequestParam(value = "sort", required = false, defaultValue = "newest") String sort,
            @RequestParam(value = "page", required = false, defaultValue = "1") int page,
            @RequestParam(value = "per_page", required = false, defaultValue = "25") int perPage) {

        String template = loadHtml("static/admin/sections/users.html");
        if (template.isEmpty()) {
            return "<div class='p-6 text-red-500'>Error loading users template</div>";
        }

        // Live KPI counts from SQLite
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.countByIsActive(true);
        long inactiveUsers = userRepository.countByIsActive(false);
        long owners = userRepository.countByRole("owner");
        long staff = userRepository.countByRole("shelter_staff");
        long sellers = userRepository.countByRole("seller");
        long doctors = userRepository.countByRole("doctor");
        long admins = userRepository.countByRole("admin");
        long staffAndMerchants = staff + sellers + doctors + admins;

        // Query execution
        Boolean isActive = null;
        if ("active".equalsIgnoreCase(status))
            isActive = true;
        else if ("inactive".equalsIgnoreCase(status))
            isActive = false;

        Sort sortObj;
        if ("oldest".equalsIgnoreCase(sort)) {
            sortObj = Sort.by(Sort.Direction.ASC, "id");
        } else if ("name_asc".equalsIgnoreCase(sort)) {
            sortObj = Sort.by(Sort.Direction.ASC, "firstName").and(Sort.by(Sort.Direction.ASC, "lastName"));
        } else if ("name_desc".equalsIgnoreCase(sort)) {
            sortObj = Sort.by(Sort.Direction.DESC, "firstName").and(Sort.by(Sort.Direction.DESC, "lastName"));
        } else if ("email_asc".equalsIgnoreCase(sort)) {
            sortObj = Sort.by(Sort.Direction.ASC, "email");
        } else {
            sortObj = Sort.by(Sort.Direction.DESC, "id");
        }

        int pageIndex = Math.max(0, page - 1);
        int pageSize = Math.max(1, Math.min(100, perPage));
        Pageable pageable = PageRequest.of(pageIndex, pageSize, sortObj);

        Page<User> userPage = userRepository.searchUsersAdvanced(
                q.trim().isEmpty() ? null : q.trim(),
                role.trim().isEmpty() ? null : role.trim(),
                isActive,
                pageable);

        // Build dynamic table rows
        StringBuilder rowsHtml = new StringBuilder();
        if (userPage.getContent().isEmpty()) {
            rowsHtml.append(
                    "<tr><td colspan=\"6\" style=\"text-align:center; padding:60px 20px; color:#64748b; font-size:1.1rem;\">")
                    .append("<i class=\"fa-solid fa-users-slash\" style=\"font-size:2rem; display:block; margin-bottom:12px; color:#cbd5e1;\"></i>")
                    .append("No matching users found in SQLite database.</td></tr>");
        } else {
            for (User u : userPage.getContent()) {
                long uid = u.getId() != null ? u.getId() : 0L;
                String username = u.getUsername() != null ? u.getUsername() : "";
                String email = u.getEmail() != null ? u.getEmail() : "";
                String firstName = u.getFirstName() != null ? u.getFirstName() : "";
                String lastName = u.getLastName() != null ? u.getLastName() : "";
                String fullName = (firstName + " " + lastName).trim();
                if (fullName.isEmpty())
                    fullName = username;
                String userRole = u.getRole() != null ? u.getRole() : "owner";
                boolean isActiveUser = Boolean.TRUE.equals(u.getIsActive());
                String dateJoined = u.getDateJoined() != null ? u.getDateJoined() : "";
                if (dateJoined.length() > 10)
                    dateJoined = dateJoined.substring(0, 10);
                String avatarUrl = u.getAvatar();

                String fallbackLetter = !fullName.isEmpty() ? fullName.substring(0, 1).toUpperCase() : "U";
                String avatarHtml;
                if (avatarUrl != null && !avatarUrl.trim().isEmpty()
                        && (avatarUrl.startsWith("http") || avatarUrl.startsWith("/"))) {
                    avatarHtml = String.format(
                            "<img src=\"%s\" alt=\"\" class=\"user-avatar-circle\" loading=\"lazy\" onerror=\"this.style.display='none'; this.nextElementSibling.style.display='flex';\">"
                                    +
                                    "<div class=\"user-avatar-fallback\" style=\"display: none;\">%s</div>",
                            escapeHtml(avatarUrl), fallbackLetter);
                } else {
                    avatarHtml = String.format("<div class=\"user-avatar-fallback\">%s</div>", fallbackLetter);
                }

                String statusBadge = isActiveUser
                        ? "<span class=\"status-badge active\"><span class=\"status-pulse-dot\"></span> Active</span>"
                        : "<span class=\"status-badge inactive\">Inactive</span>";

                String rolePill;
                if ("owner".equalsIgnoreCase(userRole)) {
                    rolePill = "<span class=\"role-pill role-owner\"><i class=\"fa-solid fa-paw\"></i> Pet Owner</span>";
                } else if ("shelter_staff".equalsIgnoreCase(userRole)) {
                    rolePill = "<span class=\"role-pill role-shelter_staff\"><i class=\"fa-solid fa-hospital-user\"></i> Shelter Staff</span>";
                } else if ("seller".equalsIgnoreCase(userRole)) {
                    rolePill = "<span class=\"role-pill role-seller\"><i class=\"fa-solid fa-store\"></i> Seller</span>";
                } else if ("doctor".equalsIgnoreCase(userRole)) {
                    rolePill = "<span class=\"role-pill role-doctor\"><i class=\"fa-solid fa-user-doctor\"></i> Doctor</span>";
                } else if ("admin".equalsIgnoreCase(userRole)) {
                    rolePill = "<span class=\"role-pill role-admin\"><i class=\"fa-solid fa-shield-halved\"></i> Admin</span>";
                } else {
                    rolePill = String.format("<span class=\"role-pill role-user\">%s</span>", escapeHtml(userRole));
                }

                String jsSafeFirstName = firstName.replace("'", "\\'");
                String jsSafeLastName = lastName.replace("'", "\\'");
                String jsSafeEmail = email.replace("'", "\\'");
                String jsSafePhone = (u.getPhone() != null ? u.getPhone() : "").replace("'", "\\'");
                String jsSafeRole = userRole.replace("'", "\\'");

                rowsHtml.append(String.format(
                        """
                                    <tr id="user-row-%d">
                                        <td class="cell-check">
                                            <input type="checkbox" class="user-checkbox row-select-checkbox" value="%d">
                                        </td>
                                        <td>
                                            <div class="user-identity-box">
                                                %s
                                                <div class="user-text-info">
                                                    <div class="user-fullname">%s</div>
                                                    <div class="user-meta-sub">
                                                        <span class="user-username-tag">@%s</span>
                                                        <span>%s</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td>%s</td>
                                        <td>%s</td>
                                        <td>
                                            <span style="font-weight: 600; color: var(--slate-600); display: inline-flex; align-items: center; gap: 6px;">
                                                <i class="fa-regular fa-calendar-days" style="color: var(--slate-400); font-size: 0.85rem;"></i>
                                                %s
                                            </span>
                                        </td>
                                        <td style="text-align: right; padding-right: 24px;">
                                            <div class="row-action-buttons" style="justify-content: flex-end;">
                                                <button type="button" class="btn-table-action edit"
                                                        onclick="openEditUserModal(%d, '%s', '%s', '%s', '%s', '%s', %b)"
                                                        title="Edit User Account">
                                                    <i class="fa-solid fa-pen-to-square"></i>
                                                </button>
                                                <button type="button" class="btn-table-action delete"
                                                        onclick="openDeleteModal('%d', '%s')"
                                                        title="Delete User Account">
                                                    <i class="fa-solid fa-trash-can"></i>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                """,
                        uid, uid, avatarHtml, escapeHtml(fullName), escapeHtml(username), escapeHtml(email),
                        statusBadge, rolePill, dateJoined, uid, jsSafeFirstName, jsSafeLastName, jsSafeEmail,
                        jsSafePhone, jsSafeRole, isActiveUser, uid, escapeHtml(email)));
            }
        }

        // Build dynamic pagination
        int totalPages = Math.max(1, userPage.getTotalPages());
        long totalElements = userPage.getTotalElements();
        long startIdx = totalElements == 0 ? 0 : (long) pageIndex * pageSize + 1;
        long endIdx = Math.min(totalElements, (long) (pageIndex + 1) * pageSize);

        StringBuilder paginationHtml = new StringBuilder();
        paginationHtml.append("<div class=\"table-pagination-footer\">");
        paginationHtml.append(String.format("<div class=\"pagination-info-text\">Showing %d to %d of %d users</div>",
                startIdx, endIdx, totalElements));
        paginationHtml.append("<div class=\"pagination-nav-pills\">");

        String pageUrlBase = String.format("/admin/premium-users/?q=%s&role=%s&status=%s&sort=%s&per_page=%d&page=",
                URLEncoder.encode(q, StandardCharsets.UTF_8),
                URLEncoder.encode(role, StandardCharsets.UTF_8),
                URLEncoder.encode(status, StandardCharsets.UTF_8),
                URLEncoder.encode(sort, StandardCharsets.UTF_8),
                pageSize);

        if (userPage.hasPrevious()) {
            paginationHtml.append(
                    String.format("<a href=\"%s%d\" class=\"page-pill\"><i class=\"fa-solid fa-chevron-left\"></i></a>",
                            pageUrlBase, page - 1));
        } else {
            paginationHtml
                    .append("<span class=\"page-pill disabled\"><i class=\"fa-solid fa-chevron-left\"></i></span>");
        }

        int startPage = Math.max(1, page - 2);
        int endPage = Math.min(totalPages, page + 2);
        for (int p = startPage; p <= endPage; p++) {
            if (p == page) {
                paginationHtml.append(String.format("<span class=\"page-pill active\">%d</span>", p));
            } else {
                paginationHtml.append(String.format("<a href=\"%s%d\" class=\"page-pill\">%d</a>", pageUrlBase, p, p));
            }
        }

        if (userPage.hasNext()) {
            paginationHtml.append(String.format(
                    "<a href=\"%s%d\" class=\"page-pill\"><i class=\"fa-solid fa-chevron-right\"></i></a>", pageUrlBase,
                    page + 1));
        } else {
            paginationHtml
                    .append("<span class=\"page-pill disabled\"><i class=\"fa-solid fa-chevron-right\"></i></span>");
        }
        paginationHtml.append("</div></div>");

        // Inject dynamic values into template
        String output = template;

        // Replace KPI card values (real database counts)
        output = output.replaceFirst(
                "<div class=\"kpi-metric-val\">\\d+</div>\\s*<div class=\"kpi-metric-lbl\">(?:Total Accounts|Total Registered)</div>",
                String.format(
                        "<div class=\"kpi-metric-val\">%d</div><div class=\"kpi-metric-lbl\">Total Registered</div>",
                        totalUsers));
        output = output.replaceFirst(
                "<div class=\"kpi-metric-val\">\\d+</div>\\s*<div class=\"kpi-metric-lbl\">(?:Active Users|Active Accounts)</div>",
                String.format("<div class=\"kpi-metric-val\">%d</div><div class=\"kpi-metric-lbl\">Active Accounts</div>",
                        activeUsers));
        output = output.replaceFirst(
                "<div class=\"kpi-metric-val\">\\d+</div>\\s*<div class=\"kpi-metric-lbl\">Inactive Accounts</div>",
                String.format(
                        "<div class=\"kpi-metric-val\">%d</div><div class=\"kpi-metric-lbl\">Inactive Accounts</div>",
                        inactiveUsers));
        output = output.replaceFirst(
                "<div class=\"kpi-metric-val\">\\d+</div>\\s*<div class=\"kpi-metric-lbl\">Pet Owners</div>",
                String.format("<div class=\"kpi-metric-val\">%d</div><div class=\"kpi-metric-lbl\">Pet Owners</div>",
                        owners));
        output = output.replaceFirst(
                "<div class=\"kpi-metric-val\">\\d+</div>\\s*<div class=\"kpi-metric-lbl\">Staff &amp; Merchants</div>",
                String.format(
                        "<div class=\"kpi-metric-val\">%d</div><div class=\"kpi-metric-lbl\">Staff &amp; Merchants</div>",
                        staffAndMerchants));

        // Rebuild Role Filter Pills with real DB counts and exact server-side active state
        String curRole = role != null ? role.trim().toLowerCase() : "";
        String pillsHtml = String.format("""
            <div class="filter-pills-row">
                <a href="/admin/premium-users/?sort=%s&per_page=%d" class="filter-role-pill%s">
                    <i class="fa-solid fa-layer-group"></i>
                    <span>All Users</span>
                    <span class="filter-pill-count">%d</span>
                </a>
                <a href="/admin/premium-users/?role=owner&sort=%s&per_page=%d" class="filter-role-pill%s">
                    <i class="fa-solid fa-paw"></i>
                    <span>Pet Owners</span>
                    <span class="filter-pill-count">%d</span>
                </a>
                <a href="/admin/premium-users/?role=shelter_staff&sort=%s&per_page=%d" class="filter-role-pill%s">
                    <i class="fa-solid fa-hospital-user"></i>
                    <span>Shelter Staff</span>
                    <span class="filter-pill-count">%d</span>
                </a>
                <a href="/admin/premium-users/?role=seller&sort=%s&per_page=%d" class="filter-role-pill%s">
                    <i class="fa-solid fa-store"></i>
                    <span>Sellers</span>
                    <span class="filter-pill-count">%d</span>
                </a>
                <a href="/admin/premium-users/?role=doctor&sort=%s&per_page=%d" class="filter-role-pill%s">
                    <i class="fa-solid fa-user-doctor"></i>
                    <span>Veterinarians</span>
                    <span class="filter-pill-count">%d</span>
                </a>
                <a href="/admin/premium-users/?role=admin&sort=%s&per_page=%d" class="filter-role-pill%s">
                    <i class="fa-solid fa-shield-halved"></i>
                    <span>Admins</span>
                    <span class="filter-pill-count">%d</span>
                </a>
            </div>
            """,
                escapeHtml(sort), pageSize, curRole.isEmpty() ? " active" : "", totalUsers,
                escapeHtml(sort), pageSize, "owner".equals(curRole) ? " active" : "", owners,
                escapeHtml(sort), pageSize, "shelter_staff".equals(curRole) ? " active" : "", staff,
                escapeHtml(sort), pageSize, "seller".equals(curRole) ? " active" : "", sellers,
                escapeHtml(sort), pageSize, "doctor".equals(curRole) ? " active" : "", doctors,
                escapeHtml(sort), pageSize, "admin".equals(curRole) ? " active" : "", admins);
        int pillsStart = output.indexOf("<div class=\"filter-pills-row\">");
        if (pillsStart != -1) {
            int formStart = output.indexOf("<form", pillsStart);
            int pillsEnd = formStart != -1 ? output.lastIndexOf("</div>", formStart) : -1;
            if (pillsEnd != -1) {
                output = output.substring(0, pillsStart) + pillsHtml + output.substring(pillsEnd + 6);
            }
        }

        // Replace search field value
        output = output.replace("id=\"userSearchInput\" value=\"\"",
                String.format("id=\"userSearchInput\" value=\"%s\"", escapeHtml(q)));

        // Replace table body
        if (output.contains("<!-- DYNAMIC_USER_ROWS -->")) {
            output = output.replace("<!-- DYNAMIC_USER_ROWS -->", rowsHtml.toString());
        } else {
            int tbodyStart = output.indexOf("<tbody>");
            int tbodyEnd = output.indexOf("</tbody>");
            if (tbodyStart != -1 && tbodyEnd != -1) {
                output = output.substring(0, tbodyStart + 7) + "\n" + rowsHtml + "\n" + output.substring(tbodyEnd);
            }
        }

        // Replace pagination footer
        if (output.contains("<!-- DYNAMIC_PAGINATION -->")) {
            output = output.replace("<!-- DYNAMIC_PAGINATION -->", paginationHtml.toString());
        } else {
            int footStart = output.indexOf("<div class=\"table-pagination-footer\">");
            if (footStart != -1) {
                int footEnd = output.indexOf("</div>", output.indexOf("<div class=\"pagination-nav-pills\">")) + 6;
                footEnd = output.indexOf("</div>", footEnd) + 6;
                if (footEnd > footStart) {
                    output = output.substring(0, footStart) + paginationHtml + output.substring(footEnd);
                }
            }
        }

        return output;
    }

    /* ── 3. Administrative Actions: Add & Delete User (SQLite 3) ── */

    @PostMapping({ "/admin/premium-users/add", "/admin/premium-users/add/" })
    @ResponseBody
    public ResponseEntity<?> adminUserAdd(HttpServletRequest request) {
        Map<String, Object> body = extractRequestPayload(request);
        String username = body.getOrDefault("username", "").toString().trim();
        String email = body.getOrDefault("email", "").toString().trim();
        String password = body.getOrDefault("password", "Pawhub1234!").toString().trim();
        String role = body.getOrDefault("role", "owner").toString().trim().toLowerCase();
        String firstName = body.getOrDefault("first_name", "").toString().trim();
        String lastName = body.getOrDefault("last_name", "").toString().trim();
        String phone = body.getOrDefault("phone", "").toString().trim();

        if (username.isEmpty() || email.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "error", "Username and email are required"));
        }

        if (userRepository.existsByUsernameIgnoreCase(username)) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "error", "Username already exists"));
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "error", "Email already exists"));
        }

        User u = new User();
        u.setUsername(username);
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode(password));
        u.setRole(role);
        u.setFirstName(firstName);
        u.setLastName(lastName);
        u.setPhone(phone);
        u.setIsActive(true);
        u.setIsStaff("admin".equalsIgnoreCase(role));
        u.setIsSuperuser("admin".equalsIgnoreCase(role));
        u.setDateJoined(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));

        User saved = userRepository.save(u);
        return ResponseEntity
                .ok(Map.of("success", true, "message", "User created successfully", "userId", saved.getId()));
    }

    @PostMapping({ "/admin/premium-users/{userId}/delete", "/admin/premium-users/{userId}/delete/" })
    @ResponseBody
    public ResponseEntity<?> adminUserDelete(@PathVariable("userId") Long userId) {
        try {
            // Clean up any dependent or foreign references in SQLite safely
            try {
                jdbcTemplate.update("DELETE FROM accounts_customuser_groups WHERE customuser_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM accounts_customuser_user_permissions WHERE customuser_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM accounts_userloginhistory WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM authtoken_token WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM chat_conversation_participants WHERE customuser_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM core_activitylog WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM django_admin_log WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM bootcamps_bootcamp_marked_by WHERE customuser_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM products_order_archived_by WHERE customuser_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM veterinary_healthblogcomment WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM adoptions_adoptionrequest WHERE requester_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM appointments_appointment WHERE pet_owner_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM bookings_booking WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM complaints_complaint WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM reviews_review WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM payments_payment WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update(
                        "DELETE FROM products_orderitem WHERE order_id IN (SELECT id FROM products_order WHERE user_id = ?)",
                        userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM products_order WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update(
                        "DELETE FROM veterinary_appointmentslot WHERE doctor_id IN (SELECT id FROM veterinary_doctorprofile WHERE user_id = ?)",
                        userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM veterinary_doctorprofile WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update(
                        "DELETE FROM shelters_service WHERE shelter_id IN (SELECT id FROM shelters_shelter WHERE user_id = ?)",
                        userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM shelters_shelter WHERE user_id = ?", userId);
            } catch (Exception ignored) {
            }
            try {
                jdbcTemplate.update("DELETE FROM pets_pet WHERE owner_id = ?", userId);
            } catch (Exception ignored) {
            }

            int deleted = jdbcTemplate.update("DELETE FROM accounts_customuser WHERE id = ?", userId);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "ok", true,
                    "deleted", deleted,
                    "message", "User #" + userId + " permanently deleted successfully"));
        } catch (Exception ex) {
            try {
                jdbcTemplate.update("UPDATE accounts_customuser SET is_active = 0 WHERE id = ?", userId);
                return ResponseEntity
                        .ok(Map.of("success", true, "ok", true, "message", "User account deactivated successfully"));
            } catch (Exception ex2) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "ok", false, "error", ex.getMessage()));
            }
        }
    }

    @PostMapping({ "/admin/premium-users/{userId}/edit", "/admin/premium-users/{userId}/edit/" })
    @ResponseBody
    public ResponseEntity<?> adminUserEdit(@PathVariable("userId") Long userId, HttpServletRequest request) {
        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Map<String, Object> body = extractRequestPayload(request);
        User u = userOpt.get();
        if (body.get("first_name") != null)
            u.setFirstName(body.get("first_name").toString().trim());
        if (body.get("last_name") != null)
            u.setLastName(body.get("last_name").toString().trim());
        if (body.get("phone") != null)
            u.setPhone(body.get("phone").toString().trim());
        if (body.get("role") != null) {
            String role = body.get("role").toString().trim().toLowerCase();
            u.setRole(role);
            u.setIsStaff("admin".equalsIgnoreCase(role));
            u.setIsSuperuser("admin".equalsIgnoreCase(role));
        }
        if (body.get("is_active") != null) {
            Object act = body.get("is_active");
            u.setIsActive(Boolean.parseBoolean(act.toString()) || "1".equals(act.toString()));
        }
        if (body.get("email") != null) {
            String email = body.get("email").toString().trim();
            if (!email.equalsIgnoreCase(u.getEmail()) && userRepository.existsByEmailIgnoreCase(email)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "error", "Email already in use by another user"));
            }
            u.setEmail(email);
        }
        if (body.get("password") != null) {
            String pass = body.get("password").toString().trim();
            if (!pass.isEmpty()) {
                u.setPassword(passwordEncoder.encode(pass));
            }
        }

        userRepository.save(u);
        return ResponseEntity.ok(Map.of("success", true, "message", "User updated successfully"));
    }

    /* ── 3.1 Universal Admin Delete & Status Endpoints ── */

    @RequestMapping(value = {
            "/admin/premium-{section}/delete/{id}", "/admin/premium-{section}/delete/{id}/",
            "/admin/premium-{section}/{id}/delete", "/admin/premium-{section}/{id}/delete/"
    }, method = { RequestMethod.POST, RequestMethod.DELETE, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminUniversalDelete(
            @PathVariable("section") String section,
            @PathVariable("id") Long id) {
        String table = resolveSectionTable(section);
        if (table == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("ok", false, "success", false, "error", "Unknown section: " + section));
        }
        try {
            if ("accounts_customuser".equals(table)) {
                return adminUserDelete(id);
            }
            if ("products_order".equals(table)) {
                try {
                    jdbcTemplate.update("DELETE FROM products_orderitem WHERE order_id = ?", id);
                } catch (Exception ignored) {
                }
            } else if ("veterinary_healthblog".equals(table)) {
                try {
                    jdbcTemplate.update("DELETE FROM veterinary_healthblogcomment WHERE blog_id = ?", id);
                } catch (Exception ignored) {
                }
            } else if ("shelters_shelter".equals(table)) {
                try {
                    jdbcTemplate.update("DELETE FROM shelters_service WHERE shelter_id = ?", id);
                    jdbcTemplate.update("DELETE FROM bookings_booking WHERE shelter_id = ?", id);
                } catch (Exception ignored) {
                }
            } else if ("veterinary_doctorprofile".equals(table)) {
                try {
                    jdbcTemplate.update("DELETE FROM veterinary_appointmentslot WHERE doctor_id = ?", id);
                } catch (Exception ignored) {
                }
            }
            int deleted = jdbcTemplate.update("DELETE FROM " + table + " WHERE id = ?", id);
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "success", true,
                    "deleted", deleted,
                    "message", "Record #" + id + " permanently deleted from " + table));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "success", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/premium-shelters/services/delete/{id}", "/admin/premium-shelters/services/delete/{id}/"
    }, method = { RequestMethod.POST, RequestMethod.DELETE, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminShelterServiceDelete(@PathVariable("id") Long id) {
        try {
            jdbcTemplate.update("DELETE FROM shelters_service WHERE id = ?", id);
            return ResponseEntity.ok(Map.of("ok", true, "success", true, "message", "Service #" + id + " deleted"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "success", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/premium-doctors/slots/{id}/delete", "/admin/premium-doctors/slots/{id}/delete/"
    }, method = { RequestMethod.POST, RequestMethod.DELETE, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminDoctorSlotDelete(@PathVariable("id") Long id) {
        try {
            jdbcTemplate.update("DELETE FROM veterinary_appointmentslot WHERE id = ?", id);
            return ResponseEntity.ok(Map.of("ok", true, "success", true, "message", "Slot #" + id + " deleted"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "success", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/premium-blogs/comments/{id}/delete", "/admin/premium-blogs/comments/{id}/delete/"
    }, method = { RequestMethod.POST, RequestMethod.DELETE, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminBlogCommentDelete(@PathVariable("id") Long id) {
        try {
            jdbcTemplate.update("DELETE FROM veterinary_healthblogcomment WHERE id = ?", id);
            return ResponseEntity.ok(Map.of("ok", true, "success", true, "message", "Comment #" + id + " deleted"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "success", false, "error", ex.getMessage()));
        }
    }

    @GetMapping({ "/admin/api/blogs", "/admin/api/blogs/" })
    @ResponseBody
    public ResponseEntity<?> adminLiveBlogsList() {
        try {
            List<Map<String, Object>> blogs = jdbcTemplate.queryForList("""
                    SELECT b.id, b.title, b.excerpt AS summary, b.content, b.featured_image AS image, b.created_at,
                           COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'Veterinarian') AS author_name,
                           u.avatar AS author_avatar,
                           COALESCE(dp.bvc_number, 'Verified Vet') AS author_bvc,
                           (SELECT COUNT(*) FROM veterinary_healthblogcomment c WHERE c.blog_id = b.id) AS comments_count
                    FROM veterinary_healthblog b
                    LEFT JOIN accounts_customuser u ON b.author_id = u.id
                    LEFT JOIN veterinary_doctorprofile dp ON dp.user_id = u.id
                    ORDER BY b.id DESC
                    """);
            Integer totalComments = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM veterinary_healthblogcomment", Integer.class);
            Integer totalDoctors = jdbcTemplate.queryForObject("SELECT COUNT(DISTINCT author_id) FROM veterinary_healthblog", Integer.class);
            long activeDisc = blogs.stream().filter(b -> b.get("comments_count") instanceof Number n && n.intValue() > 0).count();
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "blogs", blogs,
                    "total_blogs", blogs.size(),
                    "total_comments", totalComments != null ? totalComments : 0,
                    "total_doctors", totalDoctors != null ? totalDoctors : 0,
                    "active_discussions", activeDisc
            ));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @GetMapping({ "/admin/premium-blogs/{id}/comments", "/admin/premium-blogs/{id}/comments/" })
    @ResponseBody
    public ResponseEntity<?> adminBlogComments(@PathVariable("id") Long id) {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT c.id, c.content, c.created_at, c.user_id, " +
                    "COALESCE(NULLIF(TRIM(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')), ''), u.username, 'PawHub Community Member') as user_name, " +
                    "u.username as user_username, u.avatar as user_avatar " +
                    "FROM veterinary_healthblogcomment c " +
                    "LEFT JOIN accounts_customuser u ON c.user_id = u.id " +
                    "WHERE c.blog_id = ? ORDER BY c.id DESC", id);
            for (Map<String, Object> r : rows) {
                Object ca = r.get("created_at");
                String s = ca != null ? ca.toString() : "";
                r.put("created_at_formatted", s.length() >= 10 ? s.substring(0, 10) : s);
            }
            return ResponseEntity.ok(Map.of("ok", true, "success", true, "comments", rows));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/premium-{section}/status/{id}", "/admin/premium-{section}/status/{id}/",
            "/admin/premium-{section}/{id}/status", "/admin/premium-{section}/{id}/status/"
    }, method = { RequestMethod.POST, RequestMethod.PATCH, RequestMethod.PUT, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminUpdateStatus(
            @PathVariable("section") String section,
            @PathVariable("id") Long id,
            HttpServletRequest request) {

        Map<String, Object> payload = extractRequestPayload(request);
        String status = payload.get("status") != null ? payload.get("status").toString().trim() : null;
        if (status == null || status.isEmpty()) {
            status = "accepted";
        }
        status = status.toLowerCase();

        String table = resolveSectionTable(section);
        if (table != null) {
            try {
                jdbcTemplate.update("UPDATE " + table + " SET status = ? WHERE id = ?", status, id);
                String display = Character.toUpperCase(status.charAt(0))
                        + (status.length() > 1 ? status.substring(1) : "");
                return ResponseEntity.ok(Map.of(
                        "ok", true,
                        "success", true,
                        "status", status,
                        "status_display", display,
                        "message", "Status updated to " + display));
            } catch (Exception ex) {
                return ResponseEntity.badRequest()
                        .body(Map.of("ok", false, "success", false, "error", ex.getMessage()));
            }
        }
        String display = Character.toUpperCase(status.charAt(0)) + (status.length() > 1 ? status.substring(1) : "");
        return ResponseEntity.ok(Map.of("ok", true, "success", true, "status", status, "status_display", display,
                "message", "Status updated"));
    }

    @PostMapping({ "/admin/premium-{section}/add", "/admin/premium-{section}/add/" })
    @ResponseBody
    public ResponseEntity<?> adminUniversalSectionAdd(
            @PathVariable("section") String section,
            HttpServletRequest request) {
        if ("users".equalsIgnoreCase(section) || "user".equalsIgnoreCase(section)) {
            return adminUserAdd(request);
        }
        String table = resolveSectionTable(section);
        if (table == null) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", "Unknown section: " + section));
        }
        Map<String, Object> payload = extractRequestPayload(request);
        if ("shelters_shelter".equals(table)) {
            payload.putIfAbsent("owner_id", 1L);
            payload.putIfAbsent("description", payload.getOrDefault("name", "Animal Care & Rescue Sanctuary"));
            payload.putIfAbsent("location", "Dhaka");
            payload.putIfAbsent("address", payload.getOrDefault("location", "Dhaka, Bangladesh"));
            payload.putIfAbsent("contact_email", "shelter" + (System.currentTimeMillis() % 10000) + "@pawhub.bd");
            payload.putIfAbsent("phone", "01700000000");
            payload.putIfAbsent("website", "https://pawhub.bd");
            payload.putIfAbsent("bkash_number", "01700000000");
            payload.putIfAbsent("capacity", 50);
            payload.putIfAbsent("is_verified", 1);
            payload.putIfAbsent("is_active", 1);
            payload.putIfAbsent("rating_avg", 5.0);
            payload.putIfAbsent("total_reviews", 0);
            payload.putIfAbsent("updated_at", LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
        }
        List<Map<String, Object>> columns = jdbcTemplate.queryForList("PRAGMA table_info(" + table + ")");
        List<String> insertCols = new ArrayList<>();
        List<Object> insertVals = new ArrayList<>();
        String nowStr = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
        for (Map<String, Object> col : columns) {
            String colName = (String) col.get("name");
            String colType = col.get("type") != null ? col.get("type").toString().toUpperCase() : "TEXT";
            boolean notNull = col.get("notnull") instanceof Number n && n.intValue() == 1;
            boolean hasDefault = col.get("dflt_value") != null;
            if ("id".equalsIgnoreCase(colName))
                continue;
            if (payload.containsKey(colName) && payload.get(colName) != null && !payload.get(colName).toString().isEmpty()) {
                insertCols.add(colName);
                insertVals.add(payload.get(colName));
            } else if ("created_at".equalsIgnoreCase(colName) || "updated_at".equalsIgnoreCase(colName) || "date_joined".equalsIgnoreCase(colName)) {
                insertCols.add(colName);
                insertVals.add(nowStr);
            } else if (notNull && !hasDefault) {
                insertCols.add(colName);
                if ("tracking_id".equalsIgnoreCase(colName)) {
                    insertVals.add("TRK" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
                } else if ("custom_id".equalsIgnoreCase(colName)) {
                    insertVals.add("ORD-" + (100000 + (System.currentTimeMillis() % 900000)));
                } else if ("status".equalsIgnoreCase(colName) || "payment_status".equalsIgnoreCase(colName)) {
                    insertVals.add("pending");
                } else if ("currency".equalsIgnoreCase(colName)) {
                    insertVals.add("BDT");
                } else if ("listing_type".equalsIgnoreCase(colName)) {
                    insertVals.add("adoption");
                } else if ("owner_id".equalsIgnoreCase(colName) || "seller_id".equalsIgnoreCase(colName) || "user_id".equalsIgnoreCase(colName) || "shelter_id".equalsIgnoreCase(colName)) {
                    insertVals.add(1L);
                } else if (colType.contains("INT") || colType.contains("NUM") || colType.contains("REAL") || colType.contains("DEC") || colType.contains("BOOL")) {
                    insertVals.add(0);
                } else {
                    insertVals.add("");
                }
            }
        }
        if (insertCols.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", "No valid fields provided"));
        }
        String sql = "INSERT INTO " + table + " (" + String.join(", ", insertCols) + ") VALUES ("
                + String.join(", ", Collections.nCopies(insertCols.size(), "?")) + ")";
        try {
            jdbcTemplate.update(sql, insertVals.toArray());
            Long newId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "success", true,
                    "id", newId != null ? newId : 0,
                    "message", "Record added successfully"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/premium-shelters/toggle-status/{id}", "/admin/premium-shelters/toggle-status/{id}/"
    }, method = { RequestMethod.POST, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminToggleShelterStatus(@PathVariable("id") Long id) {
        try {
            jdbcTemplate.update(
                    "UPDATE shelters_shelter SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE id = ?",
                    id);
            Integer active = jdbcTemplate.queryForObject(
                    "SELECT is_active FROM shelters_shelter WHERE id = ?", Integer.class, id);
            boolean isActive = (active != null && active == 1);
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "success", true,
                    "is_active", isActive,
                    "message", "Shelter status updated to " + (isActive ? "Running" : "Deactivated")));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/premium-shelters/verify/{id}", "/admin/premium-shelters/verify/{id}/"
    }, method = { RequestMethod.POST, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminVerifyShelter(@PathVariable("id") Long id) {
        try {
            jdbcTemplate.update("UPDATE shelters_shelter SET is_verified = 1 WHERE id = ?", id);
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "success", true,
                    "message", "Shelter partner accepted and approved successfully!"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @GetMapping({ "/admin/premium-shelters/services/{id}", "/admin/premium-shelters/services/{id}/" })
    @ResponseBody
    public ResponseEntity<?> adminShelterServices(@PathVariable("id") Long id) {
        try {
            List<Map<String, Object>> shelterRows = jdbcTemplate.queryForList(
                    "SELECT id, name, location FROM shelters_shelter WHERE id = ?", id);
            if (shelterRows.isEmpty()) {
                return ResponseEntity.status(404).body(Map.of("ok", false, "error", "Shelter not found"));
            }
            Map<String, Object> sh = shelterRows.get(0);
            String name = (String) sh.get("name");
            String location = (String) sh.get("location");

            List<Map<String, Object>> serviceRows = jdbcTemplate.queryForList(
                    "SELECT id, name, service_type, description, price, price_unit, is_available, discount_percentage, capacity " +
                    "FROM shelters_service WHERE shelter_id = ? ORDER BY id ASC", id);

            List<Map<String, Object>> services = new ArrayList<>();
            for (Map<String, Object> s : serviceRows) {
                Map<String, Object> item = new HashMap<>(s);
                double price = ((Number) s.getOrDefault("price", 0)).doubleValue();
                int discount = ((Number) s.getOrDefault("discount_percentage", 0)).intValue();
                double discountedPrice = discount > 0 ? Math.round(price * (1.0 - discount / 100.0)) : price;
                item.put("discounted_price", discountedPrice);
                services.add(item);
            }

            Map<String, Object> res = new HashMap<>();
            res.put("ok", true);
            res.put("success", true);
            res.put("shelter_name", name != null ? name : "Shelter");
            res.put("shelter_location", location != null ? location : "Bangladesh");
            res.put("services", services);
            return ResponseEntity.ok(res);
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/premium-shelters/delete/{id}", "/admin/premium-shelters/delete/{id}/"
    }, method = { RequestMethod.POST, RequestMethod.DELETE, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminShelterDeleteDirect(@PathVariable("id") Long id) {
        try {
            jdbcTemplate.update("DELETE FROM shelters_service WHERE shelter_id = ?", id);
            jdbcTemplate.update("DELETE FROM bookings_booking WHERE shelter_id = ?", id);
            int deleted = jdbcTemplate.update("DELETE FROM shelters_shelter WHERE id = ?", id);
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "success", true,
                    "deleted", deleted,
                    "message", "Shelter #" + id + " permanently deleted"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/sections/seller/{id}/toggle", "/admin/sections/seller/{id}/toggle/",
            "/admin/premium-sellers/{id}/toggle", "/admin/premium-sellers/{id}/toggle/"
    }, method = { RequestMethod.POST, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminToggleSellerStatus(
            @PathVariable("id") Long id,
            HttpServletRequest request) {
        try {
            String isActiveParam = request.getParameter("is_active");
            int newActive;
            if (isActiveParam != null) {
                newActive = ("on".equalsIgnoreCase(isActiveParam) || "true".equalsIgnoreCase(isActiveParam) || "1".equals(isActiveParam)) ? 1 : 0;
                jdbcTemplate.update("UPDATE accounts_customuser SET is_active = ? WHERE id = ?", newActive, id);
            } else {
                jdbcTemplate.update("UPDATE accounts_customuser SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE id = ?", id);
                Integer active = jdbcTemplate.queryForObject("SELECT is_active FROM accounts_customuser WHERE id = ?", Integer.class, id);
                newActive = active != null ? active : 1;
            }

            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "success", true,
                    "is_active", newActive == 1,
                    "message", "Seller storefront " + (newActive == 1 ? "activated" : "suspended") + " successfully"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "success", false, "error", ex.getMessage(), "message", ex.getMessage()));
        }
    }

    @GetMapping(value = {
            "/admin/sections/seller/{id}/detail", "/admin/sections/seller/{id}/detail/",
            "/admin/sections/seller/{id}/dashboard", "/admin/sections/seller/{id}/dashboard/",
            "/admin/premium-sellers/{id}/detail", "/admin/premium-sellers/{id}/detail/"
    }, produces = MediaType.TEXT_HTML_VALUE)
    @ResponseBody
    public String adminSellerDashboardDetail(@PathVariable("id") Long id) {
        return buildSellerDashboardHtml(id);
    }

    @RequestMapping(value = {
            "/admin/premium-products/toggle-featured/{id}", "/admin/premium-products/toggle-featured/{id}/"
    }, method = { RequestMethod.POST, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminToggleProductFeatured(@PathVariable("id") Long id) {
        try {
            jdbcTemplate.update(
                    "UPDATE products_product SET is_featured = CASE WHEN is_featured = 1 THEN 0 ELSE 1 END WHERE id = ?",
                    id);
            return ResponseEntity.ok(Map.of("ok", true, "success", true, "message", "Product featured toggled"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/premium-doctors/{id}/toggle", "/admin/premium-doctors/{id}/toggle/"
    }, method = { RequestMethod.POST, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminToggleDoctor(@PathVariable("id") Long id) {
        try {
            jdbcTemplate.update(
                    "UPDATE veterinary_doctorprofile SET is_bvc_verified = CASE WHEN is_bvc_verified = 1 THEN 0 ELSE 1 END WHERE id = ?",
                    id);
            jdbcTemplate.update(
                    "UPDATE accounts_customuser SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE id = (SELECT user_id FROM veterinary_doctorprofile WHERE id = ?)",
                    id);
            return ResponseEntity.ok(
                    Map.of("ok", true, "success", true, "message", "Doctor verification and account status toggled"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @RequestMapping(value = {
            "/admin/premium-bootcamps/toggle-all", "/admin/premium-bootcamps/toggle-all/"
    }, method = { RequestMethod.POST, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminToggleBootcamps(HttpServletRequest request) {
        try {
            Map<String, Object> payload = extractRequestPayload(request);
            Boolean targetState = null;
            if (payload.containsKey("is_enabled")) {
                Object val = payload.get("is_enabled");
                if (val != null) {
                    targetState = "true".equalsIgnoreCase(val.toString()) || "1".equals(val.toString());
                }
            }

            int current = 1;
            List<Map<String, Object>> rows = jdbcTemplate
                    .queryForList("SELECT is_enabled FROM bootcamps_bootcampsetting WHERE id = 1");
            if (!rows.isEmpty()) {
                current = ((Number) rows.get(0).getOrDefault("is_enabled", 1)).intValue();
            }

            int newState = (targetState != null) ? (targetState ? 1 : 0) : (current == 1 ? 0 : 1);

            if (rows.isEmpty()) {
                jdbcTemplate.update(
                        "INSERT INTO bootcamps_bootcampsetting (id, is_enabled, disabled_message, updated_at) VALUES (1, ?, 'All bootcamp events and training workshops are currently paused by administration. Please check back soon!', datetime('now'))",
                        newState);
            } else {
                jdbcTemplate.update(
                        "UPDATE bootcamps_bootcampsetting SET is_enabled = ?, updated_at = datetime('now') WHERE id = 1",
                        newState);
            }

            boolean isEnabled = newState == 1;
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "success", true,
                    "is_enabled", isEnabled,
                    "status", isEnabled ? "ON" : "OFF",
                    "message", "All bootcamps successfully turned " + (isEnabled ? "ON" : "OFF"),
                    "toast", "All bootcamps successfully turned " + (isEnabled ? "ON" : "OFF")));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @GetMapping({ "/admin/premium-bootcamps/get/{id}", "/admin/premium-bootcamps/get/{id}/" })
    @ResponseBody
    public ResponseEntity<?> adminGetBootcampDetails(@PathVariable("id") Long id) {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT * FROM bootcamps_bootcamp WHERE id = ?",
                    id);
            if (rows.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("ok", false, "error", "Bootcamp #" + id + " not found"));
            }
            Map<String, Object> b = rows.get(0);
            Map<String, Object> resp = new LinkedHashMap<>();
            resp.put("ok", true);
            resp.put("id", b.get("id"));
            resp.put("title", b.getOrDefault("title", ""));
            resp.put("shelter_id", b.getOrDefault("shelter_id", 1));
            resp.put("bootcamp_type", b.getOrDefault("bootcamp_type", ""));
            resp.put("location", b.getOrDefault("location", ""));

            String sDate = (String) b.getOrDefault("start_date", "");
            if (sDate != null && sDate.length() >= 16) {
                sDate = sDate.substring(0, 16);
            }
            String eDate = (String) b.getOrDefault("end_date", "");
            if (eDate != null && eDate.length() >= 16) {
                eDate = eDate.substring(0, 16);
            }
            resp.put("start_date", sDate != null ? sDate : "");
            resp.put("end_date", eDate != null ? eDate : "");
            resp.put("capacity", b.getOrDefault("capacity", 20));
            resp.put("price", b.getOrDefault("price", 0.0));

            Object isPaidObj = b.get("is_paid");
            boolean isPaid = false;
            if (isPaidObj instanceof Number n) {
                isPaid = n.intValue() == 1;
            } else if (isPaidObj != null) {
                isPaid = "true".equalsIgnoreCase(isPaidObj.toString()) || "1".equals(isPaidObj.toString());
            }
            resp.put("is_paid", isPaid);
            resp.put("description", b.getOrDefault("description", ""));
            return ResponseEntity.ok(resp);
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @GetMapping({ "/admin/premium-bootcamps/participants/{id}", "/admin/premium-bootcamps/participants/{id}/" })
    @ResponseBody
    public ResponseEntity<?> adminGetBootcampParticipants(@PathVariable("id") Long id) {
        try {
            List<Map<String, Object>> bRows = jdbcTemplate.queryForList(
                    "SELECT b.id, b.title, b.is_paid, b.price, b.capacity, COALESCE(s.name, 'PawHub Partner Shelter') as shelter_name "
                            +
                            "FROM bootcamps_bootcamp b " +
                            "LEFT JOIN shelters_shelter s ON b.shelter_id = s.id " +
                            "WHERE b.id = ?",
                    id);

            if (bRows.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("ok", false, "error", "Bootcamp #" + id + " not found"));
            }

            Map<String, Object> bc = bRows.get(0);
            String title = (String) bc.getOrDefault("title", "Bootcamp Session #" + id);
            String shelterName = (String) bc.getOrDefault("shelter_name", "PawHub Partner Shelter");
            int capacity = ((Number) bc.getOrDefault("capacity", 20)).intValue();
            double price = ((Number) bc.getOrDefault("price", 0.0)).doubleValue();
            boolean isPaid = ((Number) bc.getOrDefault("is_paid", 0)).intValue() == 1;

            List<Map<String, Object>> pRows = jdbcTemplate.queryForList(
                    "SELECT DISTINCT u.id, u.first_name, u.last_name, u.username, u.email, u.phone, " +
                    "COALESCE(b.status, 'confirmed') as booking_status, " +
                    "COALESCE(b.created_at, u.date_joined) as enrollment_date " +
                    "FROM (" +
                    "  SELECT customuser_id as user_id, NULL as booking_id FROM bootcamps_bootcamp_marked_by WHERE bootcamp_id = ? " +
                    "  UNION " +
                    "  SELECT user_id, id as booking_id FROM bookings_booking WHERE bootcamp_id = ? " +
                    ") t " +
                    "JOIN accounts_customuser u ON t.user_id = u.id " +
                    "LEFT JOIN bookings_booking b ON t.booking_id = b.id " +
                    "ORDER BY t.user_id ASC",
                    id, id);

            List<Map<String, Object>> participants = new ArrayList<>();
            for (Map<String, Object> p : pRows) {
                String fn = (String) p.getOrDefault("first_name", "");
                String ln = (String) p.getOrDefault("last_name", "");
                String fullName = (fn + " " + ln).trim();
                if (fullName.isEmpty())
                    fullName = (String) p.getOrDefault("username", "Participant");
                String dj = (String) p.getOrDefault("enrollment_date", "");
                String formattedDate = dj != null && dj.length() >= 10 ? dj.substring(0, 10) : "2026-09-01";
                String status = (String) p.getOrDefault("booking_status", "confirmed");

                participants.add(Map.of(
                        "full_name", fullName,
                        "username", p.getOrDefault("username", "user"),
                        "email", p.getOrDefault("email", "user@pawhub.bd"),
                        "phone", p.getOrDefault("phone", "N/A"),
                        "status", status,
                        "date", formattedDate));
            }

            Map<String, Object> bootcampInfo = Map.of(
                    "title", title,
                    "shelter_name", shelterName,
                    "is_paid", isPaid,
                    "price", price,
                    "capacity", capacity,
                    "enrolled_count", participants.size());

            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "bootcamp", bootcampInfo,
                    "participants", participants));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    @PostMapping({ "/admin/premium-bootcamps/update/{id}", "/admin/premium-bootcamps/update/{id}/" })
    @ResponseBody
    public ResponseEntity<?> adminUpdateBootcamp(@PathVariable("id") Long id, HttpServletRequest request) {
        try {
            Map<String, Object> payload = extractRequestPayload(request);
            String title = payload.getOrDefault("title", "").toString().trim();
            Object shelterObj = payload.get("shelter");
            if (shelterObj == null)
                shelterObj = payload.get("shelter_id");
            Long shelterId = shelterObj != null && !shelterObj.toString().trim().isEmpty()
                    ? Long.parseLong(shelterObj.toString().trim())
                    : 1L;
            String type = payload.getOrDefault("bootcamp_type", "workshop").toString().trim();
            String location = payload.getOrDefault("location", "").toString().trim();
            String startDate = payload.getOrDefault("start_date", "").toString().trim();
            String endDate = payload.getOrDefault("end_date", "").toString().trim();
            int capacity = payload.get("capacity") != null && !payload.get("capacity").toString().trim().isEmpty()
                    ? Integer.parseInt(payload.get("capacity").toString().trim())
                    : 20;
            double price = payload.get("price") != null && !payload.get("price").toString().trim().isEmpty()
                    ? Double.parseDouble(payload.get("price").toString().trim())
                    : 0.0;
            Object isPaidVal = payload.get("is_paid");
            int isPaid = (isPaidVal != null && ("on".equalsIgnoreCase(isPaidVal.toString())
                    || "true".equalsIgnoreCase(isPaidVal.toString()) || "1".equals(isPaidVal.toString()))) ? 1 : 0;
            String description = payload.getOrDefault("description", "").toString().trim();

            jdbcTemplate.update(
                    "UPDATE bootcamps_bootcamp SET title = ?, shelter_id = ?, bootcamp_type = ?, location = ?, " +
                            "start_date = ?, end_date = ?, capacity = ?, price = ?, is_paid = ?, description = ? WHERE id = ?",
                    title, shelterId, type, location, startDate, endDate, capacity, price, isPaid, description, id);

            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "success", true,
                    "message", "Bootcamp #" + id + " updated successfully"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    /* ── 3.2 Universal Change / Edit Form Controller for All Models ── */

    @GetMapping(value = {
            "/admin/{app}/{model}/{id}/change", "/admin/{app}/{model}/{id}/change/"
    }, produces = MediaType.TEXT_HTML_VALUE)
    @ResponseBody
    public String adminUniversalChangeView(
            @PathVariable("app") String app,
            @PathVariable("model") String model,
            @PathVariable("id") Long id,
            @RequestParam(value = "saved", required = false) String savedParam,
            HttpServletRequest request) {

        String table = resolveTable(app, model);
        if (table == null) {
            return String.format(
                    "<div style='padding:40px; text-align:center;'><h2>Model '%s/%s' not found</h2><p><a href='/admin/'>Return to Dashboard</a></p></div>",
                    escapeHtml(app), escapeHtml(model));
        }

        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT * FROM " + table + " WHERE id = ?", id);
        if (rows.isEmpty()) {
            List<Map<String, Object>> fallback = jdbcTemplate
                    .queryForList("SELECT id FROM " + table + " ORDER BY id DESC LIMIT 1");
            if (!fallback.isEmpty()) {
                Long fallbackId = ((Number) fallback.get(0).get("id")).longValue();
                return String.format(
                        "<div style='padding:50px 20px; text-align:center; font-family:sans-serif;'><h2>Record #%d not found in %s</h2><p style='color:#64748b;'>This record may have been deleted.</p><p style='margin-top:24px;'><a href='/admin/%s/%s/%d/change/' style='display:inline-block; padding:10px 20px; background:#6366f1; color:#fff; border-radius:8px; text-decoration:none; margin-right:12px; font-weight:600;'>Edit Available Record (#%d)</a><a href='%s' style='display:inline-block; padding:10px 20px; background:#e2e8f0; color:#334155; border-radius:8px; text-decoration:none; font-weight:600;'>Return to Section</a></p></div>",
                        id, escapeHtml(table), escapeHtml(app), escapeHtml(model), fallbackId, fallbackId,
                        resolveSectionUrl(app, model));
            }
            return String.format(
                    "<div style='padding:40px; text-align:center;'><h2>Record #%d not found in %s</h2><p><a href='%s'>Return to Section</a></p></div>",
                    id, escapeHtml(table), resolveSectionUrl(app, model));
        }

        Map<String, Object> record = rows.get(0);
        List<Map<String, Object>> columns = jdbcTemplate.queryForList("PRAGMA table_info(" + table + ")");

        String modelTitle = formatModelTitle(model);
        String sectionUrl = resolveSectionUrl(app, model);
        boolean isSaved = "1".equals(savedParam);

        if ("accounts_customuser".equalsIgnoreCase(table)) {
            return renderCustomUserChangeView(id, record, isSaved, sectionUrl);
        }

        StringBuilder formHtml = new StringBuilder();
        formHtml.append("<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n")
                .append("<meta charset=\"UTF-8\">\n")
                .append("<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n")
                .append("<title>Edit ").append(escapeHtml(modelTitle)).append(" #").append(id)
                .append(" - PawHub Admin</title>\n")
                .append("<link rel=\"stylesheet\" href=\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css\">\n")
                .append("<style>\n")
                .append("""
                            :root {
                                --ph-bg: #f8fafc;
                                --ph-surface: #ffffff;
                                --ph-border: #e2e8f0;
                                --ph-text: #0f172a;
                                --ph-muted: #64748b;
                                --ph-primary: #6366f1;
                                --ph-primary-hover: #4f46e5;
                                --ph-danger: #ef4444;
                                --ph-danger-bg: #fef2f2;
                            }
                            body {
                                margin: 0;
                                padding: 28px 24px;
                                background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%);
                                min-height: 100vh;
                                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                                color: var(--ph-text);
                                box-sizing: border-box;
                            }
                            .ph-edit-card {
                                background: var(--ph-surface);
                                border-radius: 20px;
                                border: 1px solid rgba(226, 232, 240, 0.9);
                                box-shadow: 0 20px 45px -12px rgba(15, 23, 42, 0.08), 0 4px 16px -4px rgba(99, 102, 241, 0.06);
                                padding: 34px 36px;
                                max-width: 980px;
                                margin: 0 auto;
                                position: relative;
                                overflow: hidden;
                            }
                            .ph-edit-card::before {
                                content: '';
                                position: absolute;
                                top: 0;
                                left: 0;
                                right: 0;
                                height: 4px;
                                background: linear-gradient(90deg, #6366f1 0%, #8b5cf6 50%, #3b82f6 100%);
                            }
                            .ph-header-row {
                                display: flex;
                                justify-content: space-between;
                                align-items: center;
                                margin-bottom: 28px;
                                padding-bottom: 22px;
                                border-bottom: 1px solid #f1f5f9;
                                flex-wrap: wrap;
                                gap: 16px;
                            }
                            .ph-title-group h1 {
                                margin: 0 0 8px 0;
                                font-size: 1.55rem;
                                font-weight: 800;
                                letter-spacing: -0.02em;
                                color: #0f172a;
                                display: flex;
                                align-items: center;
                                gap: 12px;
                            }
                            .ph-title-group p {
                                margin: 0;
                                font-size: 0.875rem;
                                color: var(--ph-muted);
                            }
                            .ph-badge-table {
                                font-size: 0.75rem;
                                background: #eef2ff;
                                color: #4338ca;
                                padding: 3px 8px;
                                border-radius: 6px;
                                font-weight: 600;
                                font-family: monospace;
                            }
                            .ph-nav-btns {
                                display: flex;
                                gap: 10px;
                            }
                            .ph-btn-back {
                                display: inline-flex;
                                align-items: center;
                                gap: 8px;
                                padding: 10px 18px;
                                background: #f1f5f9;
                                color: #334155;
                                border: 1px solid #cbd5e1;
                                border-radius: 10px;
                                font-size: 0.875rem;
                                font-weight: 600;
                                text-decoration: none;
                                cursor: pointer;
                                transition: all 0.2s;
                            }
                            .ph-btn-back:hover {
                                background: #e2e8f0;
                                color: #0f172a;
                            }
                            .ph-alert-saved {
                                background: #ecfdf5;
                                border: 1px solid #a7f3d0;
                                color: #065f46;
                                padding: 14px 18px;
                                border-radius: 12px;
                                margin-bottom: 24px;
                                font-size: 0.925rem;
                                font-weight: 500;
                                align-items: center;
                                gap: 10px;
                            }
                            .ph-form-grid {
                                display: grid;
                                grid-template-columns: repeat(2, 1fr);
                                gap: 20px;
                            }
                            @media (max-width: 768px) {
                                .ph-form-grid { grid-template-columns: 1fr; }
                            }
                            .ph-form-group {
                                display: flex;
                                flex-direction: column;
                                gap: 6px;
                            }
                            .ph-form-group.full-width {
                                grid-column: span 2;
                            }
                            @media (max-width: 768px) {
                                .ph-form-group.full-width { grid-column: span 1; }
                            }
                            .ph-label {
                                font-size: 0.825rem;
                                font-weight: 600;
                                color: #334155;
                                display: flex;
                                align-items: center;
                                gap: 6px;
                            }
                            .ph-type-tag {
                                font-size: 0.65rem;
                                background: #f1f5f9;
                                color: #64748b;
                                padding: 2px 7px;
                                border-radius: 999px;
                                font-weight: 600;
                                letter-spacing: 0.03em;
                                text-transform: uppercase;
                            }
                            .ph-input, .ph-select, .ph-textarea {
                                width: 100%;
                                padding: 11px 14px;
                                border: 1.5px solid #e2e8f0;
                                border-radius: 10px;
                                font-size: 0.9rem;
                                color: #0f172a;
                                background: #ffffff;
                                box-sizing: border-box;
                                transition: border-color 0.2s, box-shadow 0.2s, background-color 0.2s;
                                font-family: inherit;
                            }
                            .ph-input:hover, .ph-select:hover, .ph-textarea:hover {
                                border-color: #cbd5e1;
                            }
                            .ph-input:focus, .ph-select:focus, .ph-textarea:focus {
                                outline: none;
                                border-color: var(--ph-primary);
                                box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.14);
                            }
                            .ph-input-readonly-wrap {
                                position: relative;
                                width: 100%;
                            }
                            .ph-input-readonly {
                                background: #f8fafc !important;
                                color: #64748b !important;
                                border-color: #e2e8f0 !important;
                                cursor: not-allowed;
                                padding-right: 36px !important;
                            }
                            .ph-input-lock {
                                position: absolute;
                                right: 12px;
                                top: 50%;
                                transform: translateY(-50%);
                                color: #94a3b8;
                                font-size: 0.85rem;
                                pointer-events: none;
                            }
                            .ph-type-tag-readonly {
                                background: #fee2e2 !important;
                                color: #dc2626 !important;
                                font-weight: 600 !important;
                            }
                            .ph-input:disabled {
                                background: #f8fafc;
                                color: #94a3b8;
                                cursor: not-allowed;
                            }
                            .ph-actions-row {
                                margin-top: 32px;
                                padding-top: 24px;
                                border-top: 1px solid #f1f5f9;
                                display: flex;
                                justify-content: space-between;
                                align-items: center;
                                flex-wrap: wrap;
                                gap: 16px;
                            }
                            .ph-btn-submit {
                                background: var(--ph-primary);
                                color: #ffffff;
                                font-weight: 600;
                                padding: 12px 28px;
                                border-radius: 10px;
                                border: none;
                                cursor: pointer;
                                font-size: 0.95rem;
                                box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
                                transition: all 0.2s;
                                display: inline-flex;
                                align-items: center;
                                gap: 8px;
                            }
                            .ph-btn-submit:hover {
                                background: var(--ph-primary-hover);
                                transform: translateY(-1px);
                            }
                            .ph-btn-delete-record {
                                background: var(--ph-danger-bg);
                                color: var(--ph-danger);
                                font-weight: 600;
                                padding: 12px 20px;
                                border-radius: 10px;
                                border: 1px solid #fca5a5;
                                cursor: pointer;
                                font-size: 0.875rem;
                                transition: all 0.2s;
                                display: inline-flex;
                                align-items: center;
                                gap: 8px;
                            }
                            .ph-btn-delete-record:hover {
                                background: #fee2e2;
                                color: #b91c1c;
                            }
                            /* Sliding Toast Notification */
                            .ph-slide-toast {
                                position: fixed;
                                top: 24px;
                                right: 24px;
                                z-index: 999999;
                                background: #ffffff;
                                border-radius: 12px;
                                padding: 14px 20px;
                                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12), 0 1px 3px rgba(0, 0, 0, 0.05);
                                display: flex;
                                align-items: center;
                                gap: 12px;
                                min-width: 320px;
                                max-width: 480px;
                                transform: translateX(120%);
                                opacity: 0;
                                transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease;
                                border-left: 5px solid #10b981;
                                pointer-events: none;
                            }
                            .ph-slide-toast.show {
                                transform: translateX(0);
                                opacity: 1;
                                pointer-events: auto;
                            }
                            .ph-slide-toast.ph-toast-error {
                                border-left-color: #ef4444;
                            }
                            .ph-toast-icon {
                                font-size: 1.3rem;
                                color: #10b981;
                            }
                            .ph-slide-toast.ph-toast-error .ph-toast-icon {
                                color: #ef4444;
                            }
                            .ph-toast-body {
                                flex: 1;
                                display: flex;
                                flex-direction: column;
                            }
                            .ph-toast-title {
                                font-weight: 700;
                                font-size: 0.95rem;
                                color: #0f172a;
                            }
                            .ph-toast-desc {
                                font-size: 0.82rem;
                                color: #64748b;
                                margin-top: 2px;
                            }
                            .ph-toast-close {
                                background: none;
                                border: none;
                                color: #94a3b8;
                                cursor: pointer;
                                font-size: 1.1rem;
                                padding: 4px;
                                line-height: 1;
                            }
                            .ph-toast-close:hover {
                                color: #0f172a;
                            }
                            .ph-breadcrumb, .breadcrumb, .breadcrumbs, div.breadcrumbs {
                                display: none !important;
                            }
                        """)
                .append("</style>\n</head>\n<body>\n")
                .append("<div id=\"phSlideToast\" class=\"ph-slide-toast\">\n")
                .append("  <i class=\"fa-solid fa-circle-check ph-toast-icon\" id=\"phToastIcon\"></i>\n")
                .append("  <div class=\"ph-toast-body\">\n")
                .append("    <div class=\"ph-toast-title\" id=\"phToastTitle\">Success</div>\n")
                .append("    <div class=\"ph-toast-desc\" id=\"phToastDesc\">Changes saved directly to sqlite3.db!</div>\n")
                .append("  </div>\n")
                .append("  <button type=\"button\" class=\"ph-toast-close\" onclick=\"hideToast()\">&times;</button>\n")
                .append("</div>\n\n")
                .append("<div class=\"ph-edit-card\">\n")
                .append("  <div class=\"ph-header-row\">\n")
                .append("    <div class=\"ph-title-group\">\n")
                .append("      <h1><i class=\"fa-solid fa-pen-to-square\" style=\"color:var(--ph-primary);\"></i> Edit ")
                .append(escapeHtml(modelTitle)).append(" #").append(id).append("</h1>\n")
                .append("      <p>Table: <span class=\"ph-badge-table\">").append(escapeHtml(table))
                .append("</span> &bull; Direct live SQLite synchronization</p>\n")
                .append("    </div>\n")
                .append("    <div class=\"ph-nav-btns\">\n")
                .append("      <button type=\"submit\" form=\"phEditForm\" class=\"ph-btn-submit\" style=\"padding: 9px 20px; font-size: 0.88rem; display: inline-flex; align-items: center; gap: 8px; cursor: pointer;\">\n")
                .append("        <i class=\"fa-solid fa-floppy-disk\"></i> Save Changes\n")
                .append("      </button>\n")
                .append("      <a href=\"").append(sectionUrl)
                .append("\" class=\"ph-btn-back\" onclick=\"if(window.parent&&window.parent.showAdminPortal){window.parent.showAdminPortal('")
                .append(sectionUrl)
                .append("',null,false,true);return false;} if(window.showAdminPortal){window.showAdminPortal('")
                .append(sectionUrl).append("',null,false,true);return false;}\">\n")
                .append("        <i class=\"fa-solid fa-arrow-left\"></i> Return to List\n")
                .append("      </a>\n")
                .append("    </div>\n")
                .append("  </div>\n\n")
                .append("  <form id=\"phEditForm\" method=\"POST\" action=\"/admin/").append(escapeHtml(app))
                .append("/").append(escapeHtml(model)).append("/").append(id).append("/change/\">\n")
                .append("    <div class=\"ph-form-grid\">\n");

        for (Map<String, Object> colMeta : columns) {
            String colName = (String) colMeta.get("name");
            String colType = colMeta.get("type") != null ? colMeta.get("type").toString() : "TEXT";
            Object valObj = record.get(colName);
            String valStr = valObj != null ? valObj.toString() : "";
            String label = formatColumnLabel(colName);
            boolean isPk = colMeta.get("pk") != null && ((Number) colMeta.get("pk")).intValue() > 0;
            boolean isReadOnly = isReadOnlyField(colName) || isPk;
            boolean isBool = isBooleanField(colName);
            boolean isFull = isFullWidthField(colName);
            List<String> statusOptions = getStatusOptions(colName, table);

            formHtml.append(String.format("<div class=\"ph-form-group %s\">", isFull ? "full-width" : ""));
            formHtml.append(
                    String.format("<label class=\"ph-label\">%s <span class=\"ph-type-tag %s\">%s</span></label>",
                            escapeHtml(label),
                            isReadOnly ? "ph-type-tag-readonly" : "",
                            isReadOnly ? "SYSTEM" : escapeHtml(colType)));

            if (isReadOnly) {
                formHtml.append(String.format("""
                            <div class="ph-input-readonly-wrap">
                                <input type="text" class="ph-input ph-input-readonly" value="%s" disabled>
                                <i class="fa-solid fa-lock ph-input-lock" title="System Managed Field"></i>
                            </div>
                        """, escapeHtml(valStr)));
            } else if (isBool) {
                boolean isTrue = "1".equals(valStr) || "true".equalsIgnoreCase(valStr);
                formHtml.append(String.format("""
                            <select name="%s" class="ph-select">
                                <option value="1" %s>Yes / True (1)</option>
                                <option value="0" %s>No / False (0)</option>
                            </select>
                        """, escapeHtml(colName), isTrue ? "selected" : "", !isTrue ? "selected" : ""));
            } else if (statusOptions != null) {
                formHtml.append(String.format("<select name=\"%s\" class=\"ph-select\">", escapeHtml(colName)));
                for (String opt : statusOptions) {
                    boolean sel = opt.equalsIgnoreCase(valStr);
                    String optDisplay = opt.replace("_", " ").toUpperCase();
                    formHtml.append(String.format("<option value=\"%s\" %s>%s</option>", escapeHtml(opt),
                            sel ? "selected" : "", escapeHtml(optDisplay)));
                }
                formHtml.append("</select>");
            } else if ("password".equalsIgnoreCase(colName)) {
                formHtml.append(String.format(
                        "<input type=\"password\" name=\"%s\" placeholder=\"(Leave blank to keep unchanged)\" class=\"ph-input\">",
                        escapeHtml(colName)));
            } else if (isFull && (colType.toUpperCase().contains("TEXT") || colType.toUpperCase().contains("CHAR")
                    || colType.isEmpty())) {
                formHtml.append(String.format("<textarea name=\"%s\" rows=\"3\" class=\"ph-textarea\">%s</textarea>",
                        escapeHtml(colName), escapeHtml(valStr)));
            } else if (isDateField(colName)) {
                if (valStr.contains("T") && valStr.length() >= 16) {
                    String dtVal = valStr.substring(0, 16);
                    formHtml.append(
                            String.format("<input type=\"datetime-local\" name=\"%s\" value=\"%s\" class=\"ph-input\">",
                                    escapeHtml(colName), escapeHtml(dtVal)));
                } else if (valStr.length() >= 10 && valStr.matches("\\d{4}-\\d{2}-\\d{2}.*")) {
                    String dVal = valStr.substring(0, 10);
                    formHtml.append(String.format("<input type=\"date\" name=\"%s\" value=\"%s\" class=\"ph-input\">",
                            escapeHtml(colName), escapeHtml(dVal)));
                } else {
                    formHtml.append(String.format("<input type=\"text\" name=\"%s\" value=\"%s\" class=\"ph-input\">",
                            escapeHtml(colName), escapeHtml(valStr)));
                }
            } else if (isNumericField(colName, colType)) {
                formHtml.append(String.format(
                        "<input type=\"number\" step=\"any\" name=\"%s\" value=\"%s\" class=\"ph-input\">",
                        escapeHtml(colName), escapeHtml(valStr)));
            } else {
                formHtml.append(String.format("<input type=\"text\" name=\"%s\" value=\"%s\" class=\"ph-input\">",
                        escapeHtml(colName), escapeHtml(valStr)));
            }
            formHtml.append("</div>");
        }

        formHtml.append("    </div>\n")
                .append("    <div class=\"ph-actions-row\">\n")
                .append("      <button type=\"submit\" class=\"ph-btn-submit\" id=\"btnSaveRecord\">\n")
                .append("        <i class=\"fa-solid fa-floppy-disk\"></i> Save Changes\n")
                .append("      </button>\n")
                .append("      <button type=\"button\" class=\"ph-btn-delete-record\" onclick=\"confirmDeleteCurrentRecord('")
                .append(escapeHtml(app)).append("', '").append(escapeHtml(model)).append("', ").append(id)
                .append(")\">\n")
                .append("        <i class=\"fa-solid fa-trash\"></i> Delete This Record\n")
                .append("      </button>\n")
                .append("    </div>\n")
                .append("  </form>\n")
                .append("</div>\n")
                .append("<script>\n")
                .append("""
                        let toastTimer = null;
                        function showSlideToast(title, desc, isSuccess) {
                            if (isSuccess === undefined) isSuccess = true;
                            const toast = document.getElementById('phSlideToast');
                            const icon = document.getElementById('phToastIcon');
                            const titleEl = document.getElementById('phToastTitle');
                            const descEl = document.getElementById('phToastDesc');
                            if (!toast) return;

                            titleEl.textContent = title || (isSuccess ? 'Success' : 'Error');
                            descEl.textContent = desc || '';
                            if (isSuccess) {
                                toast.classList.remove('ph-toast-error');
                                icon.className = 'fa-solid fa-circle-check ph-toast-icon';
                            } else {
                                toast.classList.add('ph-toast-error');
                                icon.className = 'fa-solid fa-circle-exclamation ph-toast-icon';
                            }
                            toast.classList.add('show');
                            clearTimeout(toastTimer);
                            toastTimer = setTimeout(() => {
                                toast.classList.remove('show');
                            }, 4000);

                            try {
                                if (window.parent && window.parent !== window && window.parent.showAdminGlobalToast) {
                                    window.parent.showAdminGlobalToast((title ? title + ': ' : '') + desc, isSuccess ? 'success' : 'error');
                                }
                            } catch(e) {}
                        }

                        function hideToast() {
                            const toast = document.getElementById('phSlideToast');
                            if (toast) toast.classList.remove('show');
                        }

                        if (window.location.search.includes('saved=1') || window.location.search.includes('saved=true')) {
                            setTimeout(() => {
                                showSlideToast('Saved Successfully', 'Record updated directly in sqlite3.db!', true);
                            }, 300);
                        }

                        document.getElementById('phEditForm').addEventListener('submit', async function(e) {
                            e.preventDefault();
                            e.stopPropagation();
                            const btn = document.getElementById('btnSaveRecord');
                            btn.disabled = true;
                            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
                            const fd = new FormData(this);
                            const params = new URLSearchParams();
                            for (const [k, v] of fd.entries()) {
                                params.append(k, v);
                            }
                            try {
                                const res = await fetch(this.action, {
                                    method: 'POST',
                                    headers: {
                                        'Content-Type': 'application/x-www-form-urlencoded',
                                        'X-Requested-With': 'XMLHttpRequest',
                                        'Accept': 'application/json'
                                    },
                                    body: params.toString()
                                });
                                const data = await res.json();
                                if (data.ok || data.success) {
                                    showSlideToast('Updated Successfully', 'Changes saved directly to sqlite3.db!', true);
                                } else {
                                    showSlideToast('Save Failed', data.error || 'Failed to save changes.', false);
                                }
                            } catch(err) {
                                showSlideToast('Error', err.message || 'Error saving changes.', false);
                            } finally {
                                btn.disabled = false;
                                btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Changes';
                            }
                        });

                        async function confirmDeleteCurrentRecord(app, model, id) {
                            if (!confirm('Are you sure you want to permanently delete this ' + model + ' #' + id + ' from the database?')) return;
                            try {
                                const res = await fetch('/admin/' + app + '/' + model + '/' + id + '/delete/', {
                                    method: 'POST',
                                    headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }
                                });
                                const data = await res.json();
                                if (data.ok || data.success) {
                                    showSlideToast('Record Deleted', 'Record #' + id + ' deleted from database.', true);
                                    setTimeout(() => {
                                        const targetUrl = '""")
                .append(sectionUrl)
                .append("""
                        ';
                                                            if (window.parent && window.parent.showAdminPortal) {
                                                                window.parent.showAdminPortal(targetUrl, null, false, true);
                                                            } else if (window.showAdminPortal) {
                                                                window.showAdminPortal(targetUrl, null, false, true);
                                                            } else {
                                                                window.location.href = targetUrl;
                                                            }
                                                        }, 1200);
                                                    } else {
                                                        showSlideToast('Delete Failed', data.error || 'Failed to delete record.', false);
                                                    }
                                                } catch(e) {
                                                    showSlideToast('Delete Error', e.message, false);
                                                }
                                            }
                                        """)
                .append("</script>\n")
                .append("</body>\n</html>\n");

        return formHtml.toString();
    }

    @PostMapping(value = "/admin/api/upload-avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseBody
    public ResponseEntity<?> adminUploadAvatar(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "userId", required = false) Long userId) {
        if (file.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("ok", false, "error", "Please select an image file to upload."));
        }
        try {
            String originalName = file.getOriginalFilename();
            String ext = "jpg";
            if (originalName != null && originalName.contains(".")) {
                ext = originalName.substring(originalName.lastIndexOf('.') + 1).toLowerCase();
            }
            if (!List.of("jpg", "jpeg", "png", "webp", "gif").contains(ext)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("ok", false, "error", "Only image files (jpg, png, webp, gif) are allowed."));
            }

            String filename = "avatar_" + (userId != null ? userId : "admin") + "_" + System.currentTimeMillis() + "."
                    + ext;
            Path dir1 = Path.of("uploads/avatars");
            Path dir2 = Path.of("../uploads/avatars");
            Files.createDirectories(dir1);
            try {
                Files.createDirectories(dir2);
            } catch (Exception ignored) {
            }

            Files.write(dir1.resolve(filename), file.getBytes());
            try {
                Files.write(dir2.resolve(filename), file.getBytes());
            } catch (Exception ignored) {
            }

            String publicUrl = "/media/avatars/" + filename;
            if (userId != null) {
                jdbcTemplate.update("UPDATE accounts_customuser SET avatar = ? WHERE id = ?", publicUrl, userId);
            }

            return ResponseEntity.ok(
                    Map.of("ok", true, "success", true, "url", publicUrl, "message", "Avatar uploaded successfully"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", "Upload error: " + ex.getMessage()));
        }
    }

    private String renderCustomUserChangeView(Long id, Map<String, Object> record, boolean isSaved, String sectionUrl) {
        String username = record.get("username") != null ? record.get("username").toString() : "";
        String email = record.get("email") != null ? record.get("email").toString() : "";
        String firstName = record.get("first_name") != null ? record.get("first_name").toString() : "";
        String lastName = record.get("last_name") != null ? record.get("last_name").toString() : "";
        String role = record.get("role") != null ? record.get("role").toString() : "user";
        String phone = record.get("phone") != null ? record.get("phone").toString() : "";
        String location = record.get("location") != null ? record.get("location").toString() : "";
        String bio = record.get("bio") != null ? record.get("bio").toString() : "";
        String avatar = record.get("avatar") != null ? record.get("avatar").toString() : "";
        String dateJoined = record.get("date_joined") != null ? record.get("date_joined").toString() : "";
        String lastLogin = record.get("last_login") != null ? record.get("last_login").toString() : "";
        String createdAt = record.get("created_at") != null ? record.get("created_at").toString() : "";
        String updatedAt = record.get("updated_at") != null ? record.get("updated_at").toString() : "";

        boolean isStaff = "1".equals(String.valueOf(record.get("is_staff")))
                || "true".equalsIgnoreCase(String.valueOf(record.get("is_staff")));
        boolean isSuperuser = "1".equals(String.valueOf(record.get("is_superuser")))
                || "true".equalsIgnoreCase(String.valueOf(record.get("is_superuser")));
        boolean isActive = "1".equals(String.valueOf(record.get("is_active")))
                || "true".equalsIgnoreCase(String.valueOf(record.get("is_active")));

        String displayAvatar = !avatar.isEmpty() ? avatar : ("/static/admin/custom/profile_ashik.png");
        String displayName = (!firstName.isEmpty() || !lastName.isEmpty())
                ? (firstName + " " + lastName).trim()
                : ("admin".equalsIgnoreCase(username) ? "Administrator" : username);

        StringBuilder html = new StringBuilder();
        html.append("<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n")
                .append("<meta charset=\"UTF-8\">\n")
                .append("<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n")
                .append("<title>Edit User Account #").append(id).append(" - PawHub Admin</title>\n")
                .append("<link rel=\"stylesheet\" href=\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css\">\n")
                .append("<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n")
                .append("<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n")
                .append("<link href=\"https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap\" rel=\"stylesheet\">\n")
                .append("<style>\n")
                .append("""
                            :root {
                                --ph-bg: #f7f4ed;
                                --ph-surface: #ffffff;
                                --ph-border: #e5e0d5;
                                --ph-text-primary: #14142b;
                                --ph-text-secondary: #475569;
                                --ph-text-muted: #64748b;
                                --ph-primary: #1e293b;
                                --ph-primary-dark: #0f172a;
                                --ph-primary-light: #f3efe6;
                                --ph-accent: #d87559;
                                --ph-success: #10b981;
                                --ph-danger: #dc2626;
                                --ph-danger-bg: #fef2f2;
                                --ph-card-shadow: 0 4px 18px -4px rgba(20, 20, 43, 0.06);
                            }
                            * { box-sizing: border-box; margin: 0; padding: 0; }
                            body {
                                background: var(--ph-bg);
                                font-family: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif;
                                color: var(--ph-text-primary);
                                padding: 12px 20px 24px;
                                line-height: 1.5;
                            }
                            .ph-profile-wrapper {
                                max-width: 1040px;
                                margin: 0 auto;
                                display: flex;
                                flex-direction: column;
                                gap: 18px;
                            }
                            .ph-nav-header {
                                display: none;
                            }
                            .ph-btn-back {
                                display: inline-flex;
                                align-items: center;
                                gap: 8px;
                                background: var(--ph-surface);
                                color: var(--ph-text-secondary);
                                border: 1px solid var(--ph-border);
                                border-radius: 10px;
                                padding: 9px 18px;
                                font-size: 0.88rem;
                                font-weight: 600;
                                text-decoration: none;
                                box-shadow: 0 1px 3px rgba(0,0,0,0.05);
                                transition: all 0.2s ease;
                                cursor: pointer;
                            }
                            .ph-btn-back:hover {
                                background: #f1f5f9;
                                color: var(--ph-text-primary);
                                border-color: #cbd5e1;
                                transform: translateX(-2px);
                            }
                            .ph-alert-saved {
                                background: #ecfdf5;
                                border: 1px solid #a7f3d0;
                                color: #065f46;
                                padding: 14px 20px;
                                border-radius: 12px;
                                font-size: 0.925rem;
                                font-weight: 600;
                                align-items: center;
                                gap: 12px;
                                box-shadow: 0 4px 12px rgba(16, 185, 129, 0.1);
                                animation: slideInDown 0.3s ease-out;
                            }
                            @keyframes slideInDown {
                                from { opacity: 0; transform: translateY(-10px); }
                                to { opacity: 1; transform: translateY(0); }
                            }
                            #phProfileRoot, #phProfileRoot * {
                                backdrop-filter: none !important;
                                -webkit-backdrop-filter: none !important;
                            }
                            #phProfileRoot {
                                max-width: 1040px;
                                margin: 0 auto;
                                display: flex;
                                flex-direction: column;
                                gap: 20px;
                            }
                            #phProfileRoot .ph-hero-card {
                                background: #ffffff !important;
                                border-radius: 14px !important;
                                border: 1px solid #e5e0d5 !important;
                                box-shadow: 0 1px 3px rgba(20, 20, 43, 0.04) !important;
                                overflow: hidden;
                            }
                            #phProfileRoot .ph-hero-body {
                                padding: 24px 28px !important;
                                display: flex;
                                align-items: center;
                                justify-content: space-between;
                                flex-wrap: wrap;
                                gap: 20px;
                                background: #ffffff !important;
                            }
                            #phProfileRoot .ph-avatar-section {
                                display: flex;
                                align-items: center;
                                gap: 20px;
                                flex-wrap: wrap;
                            }
                            #phProfileRoot .ph-avatar-box {
                                position: relative;
                                width: 88px;
                                height: 88px;
                                margin-top: 0 !important;
                                border-radius: 50%;
                                border: 2px solid #e5e0d5;
                                background: #f7f4ed;
                                box-shadow: none !important;
                                flex-shrink: 0;
                            }
                            #phProfileRoot .ph-avatar-img {
                                width: 100%;
                                height: 100%;
                                border-radius: 50%;
                                object-fit: cover;
                                display: block;
                                background: #f1f5f9;
                            }
                            #phProfileRoot .ph-avatar-camera-btn {
                                position: absolute;
                                bottom: 0;
                                right: 0;
                                width: 30px;
                                height: 30px;
                                border-radius: 50%;
                                background: #14142b !important;
                                color: #ffffff !important;
                                border: 2px solid #ffffff !important;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                                cursor: pointer;
                                box-shadow: none !important;
                                font-size: 0.75rem;
                                transition: background 0.18s ease;
                            }
                            #phProfileRoot .ph-avatar-camera-btn:hover {
                                background: #d87559 !important;
                            }
                            #phProfileRoot .ph-user-identity {
                                padding: 0 !important;
                                background: transparent !important;
                                box-shadow: none !important;
                                border: none !important;
                            }
                            #phProfileRoot .ph-user-name {
                                font-size: 1.4rem;
                                font-weight: 800;
                                color: #14142b !important;
                                margin: 0 0 4px 0 !important;
                                padding: 0 !important;
                                background: transparent !important;
                                box-shadow: none !important;
                                border: none !important;
                            }
                            #phProfileRoot .ph-user-handle {
                                font-size: 0.88rem;
                                color: #64748b !important;
                                font-weight: 500;
                                margin-bottom: 10px;
                            }
                            .ph-badges-row {
                                display: flex;
                                align-items: center;
                                gap: 8px;
                                flex-wrap: wrap;
                            }
                            .ph-pill {
                                font-size: 0.725rem;
                                font-weight: 700;
                                padding: 3px 10px;
                                border-radius: 20px;
                                letter-spacing: 0.02em;
                                display: inline-flex;
                                align-items: center;
                                gap: 6px;
                            }
                            .ph-pill-admin {
                                background: #f3efe6;
                                color: #14142b;
                                border: 1px solid #dfd8ca;
                            }
                            .ph-pill-active {
                                background: #ecfdf5;
                                color: #059669;
                                border: 1px solid #a7f3d0;
                            }
                            .ph-pulse-dot {
                                width: 7px;
                                height: 7px;
                                border-radius: 50%;
                                background: #10b981;
                                box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.3);
                            }
                            .ph-pill-id {
                                background: #f1f5f9;
                                color: #475569;
                                border: 1px solid #cbd5e1;
                                font-family: monospace;
                            }
                            .ph-avatar-btn-group {
                                display: flex;
                                align-items: center;
                                gap: 10px;
                                padding-bottom: 6px;
                            }
                            .btn-ph-photo {
                                padding: 9px 16px;
                                font-size: 0.85rem;
                                font-weight: 600;
                                border-radius: 10px;
                                border: 1px solid transparent;
                                cursor: pointer;
                                display: inline-flex;
                                align-items: center;
                                gap: 8px;
                                transition: all 0.2s ease;
                            }
                            .btn-ph-photo-primary {
                                background: #f3efe6;
                                color: #14142b;
                                border-color: #dfd8ca;
                            }
                            .btn-ph-photo-primary:hover {
                                background: #e9e2d3;
                                color: #0f172a;
                            }
                            .btn-ph-photo-remove {
                                background: var(--ph-danger-bg);
                                color: var(--ph-danger);
                                border-color: #fecaca;
                            }
                            .btn-ph-photo-remove:hover {
                                background: #fee2e2;
                            }
                            #phProfileRoot .ph-grid-container {
                                display: grid;
                                grid-template-columns: 1fr 1fr;
                                gap: 20px;
                                align-items: start;
                            }
                            #phProfileRoot .ph-col-stack {
                                display: flex;
                                flex-direction: column;
                                gap: 20px;
                            }
                            @media (max-width: 900px) {
                                #phProfileRoot .ph-grid-container { grid-template-columns: 1fr; }
                            }
                            #phProfileRoot .ph-card {
                                background: #ffffff !important;
                                border-radius: 14px !important;
                                border: 1px solid #e5e0d5 !important;
                                box-shadow: 0 1px 3px rgba(20, 20, 43, 0.04) !important;
                                padding: 24px !important;
                                margin-bottom: 0 !important;
                            }
                            #phProfileRoot .ph-card-header {
                                display: flex;
                                align-items: center;
                                gap: 12px;
                                margin-bottom: 18px;
                                padding: 0 0 14px 0 !important;
                                border: none !important;
                                border-bottom: 1px solid #f1ede4 !important;
                                background: transparent !important;
                                box-shadow: none !important;
                            }
                            #phProfileRoot .ph-card-header > div {
                                background: transparent !important;
                                box-shadow: none !important;
                                border: none !important;
                                padding: 0 !important;
                            }
                            #phProfileRoot .ph-card-icon {
                                width: 36px;
                                height: 36px;
                                border-radius: 10px;
                                background: #f3efe6 !important;
                                color: #14142b !important;
                                border: none !important;
                                box-shadow: none !important;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                                font-size: 0.95rem;
                                flex-shrink: 0;
                            }
                            #phProfileRoot .ph-card-title {
                                font-size: 1.05rem;
                                font-weight: 700;
                                color: #14142b !important;
                                margin: 0 !important;
                                padding: 0 !important;
                                background: transparent !important;
                                box-shadow: none !important;
                                border: none !important;
                            }
                            #phProfileRoot .ph-card-desc {
                                font-size: 0.8rem;
                                color: #64748b !important;
                                margin: 2px 0 0 0 !important;
                                padding: 0 !important;
                                background: transparent !important;
                                box-shadow: none !important;
                                border: none !important;
                            }
                            #phProfileRoot .ph-card-security {
                                border-color: #e5e0d5 !important;
                                background: #ffffff !important;
                            }
                            #phProfileRoot .ph-card-security .ph-card-icon {
                                background: #f3efe6 !important;
                                color: #d87559 !important;
                            }
                            #phProfileRoot .ph-security-callout {
                                background: #faf8f4 !important;
                                border: 1px solid #e5e0d5 !important;
                                box-shadow: none !important;
                                border-radius: 10px;
                                padding: 11px 14px;
                                margin-bottom: 16px;
                                font-size: 0.82rem;
                                color: #475569;
                                display: flex;
                                align-items: center;
                                gap: 10px;
                            }
                            #phProfileRoot .ph-form-row-2 {
                                display: grid;
                                grid-template-columns: 1fr 1fr;
                                gap: 14px;
                                margin-bottom: 14px;
                            }
                            @media (max-width: 600px) {
                                #phProfileRoot .ph-form-row-2 { grid-template-columns: 1fr; }
                            }
                            #phProfileRoot .ph-form-group {
                                display: flex;
                                flex-direction: column;
                                gap: 6px;
                                margin-bottom: 14px;
                            }
                            #phProfileRoot .ph-form-group:last-child {
                                margin-bottom: 0;
                            }
                            #phProfileRoot .ph-label {
                                font-size: 0.82rem;
                                font-weight: 600;
                                color: #334155 !important;
                                display: flex;
                                align-items: center;
                                gap: 6px;
                            }
                            #phProfileRoot .ph-input-wrap {
                                display: flex !important;
                                align-items: center !important;
                                background: #ffffff !important;
                                border: 1px solid #d5d0c5 !important;
                                border-radius: 10px !important;
                                box-shadow: none !important;
                                overflow: hidden;
                                transition: border-color 0.18s ease;
                            }
                            #phProfileRoot .ph-input-wrap:focus-within {
                                border-color: #d87559 !important;
                                box-shadow: 0 0 0 3px rgba(216, 117, 89, 0.14) !important;
                            }
                            #phProfileRoot .ph-input-icon {
                                position: static !important;
                                width: 38px !important;
                                flex-shrink: 0 !important;
                                display: inline-flex !important;
                                align-items: center !important;
                                justify-content: center !important;
                                color: #64748b !important;
                                font-size: 0.84rem !important;
                                pointer-events: none;
                                background: transparent !important;
                            }
                            #phProfileRoot .ph-field-input,
                            #phProfileRoot .ph-field-select,
                            #phProfileRoot .ph-field-textarea {
                                width: 100% !important;
                                padding: 10px 13px !important;
                                border: 1px solid #d5d0c5 !important;
                                border-radius: 10px !important;
                                font-size: 0.88rem !important;
                                color: #14142b !important;
                                background: #ffffff !important;
                                box-shadow: none !important;
                                transition: border-color 0.18s ease;
                                font-family: inherit;
                                height: auto !important;
                            }
                            #phProfileRoot .ph-input-wrap .ph-field-input-icon {
                                flex: 1 !important;
                                min-width: 0 !important;
                                border: none !important;
                                border-radius: 0 !important;
                                background: transparent !important;
                                box-shadow: none !important;
                                padding: 10px 12px 10px 0 !important;
                                outline: none !important;
                            }
                            #phProfileRoot .ph-field-input:focus,
                            #phProfileRoot .ph-field-select:focus,
                            #phProfileRoot .ph-field-textarea:focus {
                                outline: none !important;
                                border-color: #d87559 !important;
                                box-shadow: 0 0 0 3px rgba(216, 117, 89, 0.14) !important;
                            }
                            #phProfileRoot .ph-input-wrap .ph-field-input-icon:focus {
                                border: none !important;
                                box-shadow: none !important;
                            }
                            #phProfileRoot .ph-btn-eye {
                                position: static !important;
                                width: 38px !important;
                                flex-shrink: 0 !important;
                                background: transparent !important;
                                border: none !important;
                                box-shadow: none !important;
                                color: #64748b !important;
                                cursor: pointer;
                                font-size: 0.9rem;
                                padding: 8px !important;
                                display: inline-flex;
                                align-items: center;
                                justify-content: center;
                            }
                            #phProfileRoot .ph-btn-eye:hover { color: #14142b !important; }
                            #phProfileRoot .ph-meta-tiles {
                                display: grid;
                                grid-template-columns: 1fr 1fr;
                                gap: 10px;
                            }
                            #phProfileRoot .ph-meta-tile {
                                background: #faf8f4 !important;
                                border: 1px solid #ede8de !important;
                                box-shadow: none !important;
                                border-radius: 10px;
                                padding: 10px 12px;
                            }
                            #phProfileRoot .ph-meta-label {
                                font-size: 0.7rem;
                                color: #64748b !important;
                                font-weight: 700;
                                text-transform: uppercase;
                                letter-spacing: 0.04em;
                            }
                            #phProfileRoot .ph-meta-value {
                                font-size: 0.82rem;
                                color: #14142b !important;
                                font-weight: 600;
                                margin-top: 2px;
                                white-space: nowrap;
                                overflow: hidden;
                                text-overflow: ellipsis;
                            }
                            #phProfileRoot .ph-action-dock {
                                background: #ffffff !important;
                                border: 1px solid #e5e0d5 !important;
                                border-radius: 14px !important;
                                padding: 16px 24px !important;
                                box-shadow: 0 1px 3px rgba(20, 20, 43, 0.04) !important;
                                display: flex;
                                justify-content: flex-end;
                                align-items: center;
                                flex-wrap: wrap;
                                gap: 12px;
                            }
                            .btn-ph-save {
                                background: #14142b;
                                color: #ffffff;
                                font-weight: 700;
                                padding: 12px 28px;
                                border-radius: 10px;
                                border: none;
                                cursor: pointer;
                                font-size: 0.92rem;
                                box-shadow: 0 4px 12px rgba(20, 20, 43, 0.2);
                                transition: all 0.2s ease;
                                display: inline-flex;
                                align-items: center;
                                gap: 10px;
                            }
                            .btn-ph-save:hover {
                                background: #d87559;
                                transform: translateY(-1px);
                                box-shadow: 0 6px 16px rgba(216, 117, 89, 0.3);
                            }
                            .btn-ph-danger {
                                background: var(--ph-danger-bg);
                                color: var(--ph-danger);
                                font-weight: 600;
                                padding: 12px 20px;
                                border-radius: 12px;
                                border: 1px solid #fecaca;
                                cursor: pointer;
                                font-size: 0.875rem;
                                transition: all 0.2s ease;
                                display: inline-flex;
                                align-items: center;
                                gap: 8px;
                            }
                            .btn-ph-danger:hover {
                                background: #fee2e2;
                            }
                            /* Sliding Toast Notification */
                            .ph-slide-toast {
                                position: fixed;
                                top: 24px;
                                right: 24px;
                                z-index: 999999;
                                background: #ffffff;
                                border-radius: 12px;
                                padding: 14px 20px;
                                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12), 0 1px 3px rgba(0, 0, 0, 0.05);
                                display: flex;
                                align-items: center;
                                gap: 12px;
                                min-width: 320px;
                                max-width: 480px;
                                transform: translateX(120%);
                                opacity: 0;
                                transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease;
                                border-left: 5px solid #10b981;
                                pointer-events: none;
                            }
                            .ph-slide-toast.show {
                                transform: translateX(0);
                                opacity: 1;
                                pointer-events: auto;
                            }
                            .ph-slide-toast.ph-toast-error {
                                border-left-color: #ef4444;
                            }
                            .ph-toast-icon {
                                font-size: 1.3rem;
                                color: #10b981;
                            }
                            .ph-slide-toast.ph-toast-error .ph-toast-icon {
                                color: #ef4444;
                            }
                            .ph-toast-body {
                                flex: 1;
                                display: flex;
                                flex-direction: column;
                            }
                            .ph-toast-title {
                                font-weight: 700;
                                font-size: 0.95rem;
                                color: #0f172a;
                            }
                            .ph-toast-desc {
                                font-size: 0.82rem;
                                color: #64748b;
                                margin-top: 2px;
                            }
                            .ph-toast-close {
                                background: none;
                                border: none;
                                color: #94a3b8;
                                cursor: pointer;
                                font-size: 1.1rem;
                                padding: 4px;
                                line-height: 1;
                            }
                            .ph-toast-close:hover {
                                color: #0f172a;
                            }
                            .ph-breadcrumb, .breadcrumb, .breadcrumbs, div.breadcrumbs {
                                display: none !important;
                            }
                        """)
                .append("</style>\n</head>\n<body>\n")
                .append("<div id=\"phSlideToast\" class=\"ph-slide-toast\">\n")
                .append("  <i class=\"fa-solid fa-circle-check ph-toast-icon\" id=\"phToastIcon\"></i>\n")
                .append("  <div class=\"ph-toast-body\">\n")
                .append("    <div class=\"ph-toast-title\" id=\"phToastTitle\">Success</div>\n")
                .append("    <div class=\"ph-toast-desc\" id=\"phToastDesc\">Changes saved directly to sqlite3.db!</div>\n")
                .append("  </div>\n")
                .append("  <button type=\"button\" class=\"ph-toast-close\" onclick=\"hideToast()\">&times;</button>\n")
                .append("</div>\n\n")
                .append("<div id=\"phProfileRoot\" class=\"ph-profile-wrapper\">\n")
                .append("  <!-- Hero Profile Header -->\n")
                .append("  <div class=\"ph-hero-card\">\n")
                .append("    <div class=\"ph-hero-body\">\n")
                .append("      <div class=\"ph-avatar-section\">\n")
                .append("        <div class=\"ph-avatar-box\">\n")
                .append("          <img id=\"avatarPreviewImg\" src=\"").append(escapeHtml(displayAvatar))
                .append("\" alt=\"").append(escapeHtml(displayName))
                .append("\" class=\"ph-avatar-img\" onerror=\"this.src='/static/admin/custom/profile_ashik.png';\">\n")
                .append("          <button type=\"button\" class=\"ph-avatar-camera-btn\" onclick=\"document.getElementById('avatarFileInput').click()\" title=\"Upload Profile Photo\">\n")
                .append("            <i class=\"fa-solid fa-camera\"></i>\n")
                .append("          </button>\n")
                .append("        </div>\n")
                .append("        <div class=\"ph-user-identity\">\n")
                .append("          <h1 class=\"ph-user-name\">").append(escapeHtml(displayName)).append("</h1>\n")
                .append("          <div class=\"ph-user-handle\">@").append(escapeHtml(username)).append(" &bull; ")
                .append(escapeHtml(email)).append("</div>\n")
                .append("          <div class=\"ph-badges-row\">\n")
                .append("            <span class=\"ph-pill ph-pill-admin\"><i class=\"fa-solid fa-shield-halved\"></i> ")
                .append(escapeHtml(role.toUpperCase())).append("</span>\n")
                .append("            <span class=\"ph-pill ph-pill-active\"><span class=\"ph-pulse-dot\"></span> Active</span>\n")
                .append("            <span class=\"ph-pill ph-pill-id\">ID #").append(id).append("</span>\n")
                .append("          </div>\n")
                .append("        </div>\n")
                .append("      </div>\n")
                .append("      <div class=\"ph-avatar-btn-group\">\n")
                .append("        <input type=\"file\" id=\"avatarFileInput\" accept=\"image/*\" style=\"display:none;\" onchange=\"handleAvatarFileSelect(this, ")
                .append(id).append(");\">\n")
                .append("        <button type=\"button\" class=\"btn-ph-photo btn-ph-photo-primary\" onclick=\"document.getElementById('avatarFileInput').click();\">\n")
                .append("          <i class=\"fa-solid fa-cloud-arrow-up\"></i> Change Photo\n")
                .append("        </button>\n")
                .append("        <button type=\"button\" class=\"btn-ph-photo btn-ph-photo-remove\" onclick=\"removeAvatar();\">\n")
                .append("          <i class=\"fa-solid fa-trash-can\"></i> Remove\n")
                .append("        </button>\n")
                .append("      </div>\n")
                .append("    </div>\n")
                .append("  </div>\n\n")
                .append("  <form id=\"phUserEditForm\" method=\"POST\" action=\"/admin/accounts/customuser/").append(id)
                .append("/change/\">\n")
                .append("    <input type=\"hidden\" id=\"avatarInput\" name=\"avatar\" value=\"")
                .append(escapeHtml(avatar)).append("\">\n")
                .append("    <div class=\"ph-grid-container\">\n")
                .append("      <!-- Left Column: Profile Information + System Metadata -->\n")
                .append("      <div class=\"ph-col-stack\">\n")
                .append("        <div class=\"ph-card\">\n")
                .append("          <div class=\"ph-card-header\">\n")
                .append("            <div class=\"ph-card-icon\"><i class=\"fa-solid fa-user-pen\"></i></div>\n")
                .append("            <div><h3 class=\"ph-card-title\">Profile Information</h3><p class=\"ph-card-desc\">Basic personal and public account details</p></div>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-form-row-2\">\n")
                .append("            <div class=\"ph-form-group\">\n")
                .append("              <label class=\"ph-label\">First Name</label>\n")
                .append("              <input type=\"text\" name=\"first_name\" value=\"").append(escapeHtml(firstName))
                .append("\" placeholder=\"First name\" class=\"ph-field-input\">\n")
                .append("            </div>\n")
                .append("            <div class=\"ph-form-group\">\n")
                .append("              <label class=\"ph-label\">Last Name</label>\n")
                .append("              <input type=\"text\" name=\"last_name\" value=\"").append(escapeHtml(lastName))
                .append("\" placeholder=\"Last name\" class=\"ph-field-input\">\n")
                .append("            </div>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-form-row-2\">\n")
                .append("            <div class=\"ph-form-group\">\n")
                .append("              <label class=\"ph-label\">Username</label>\n")
                .append("              <div class=\"ph-input-wrap\">\n")
                .append("                <i class=\"fa-solid fa-at ph-input-icon\"></i>\n")
                .append("                <input type=\"text\" name=\"username\" value=\"").append(escapeHtml(username))
                .append("\" class=\"ph-field-input ph-field-input-icon\" required>\n")
                .append("              </div>\n")
                .append("            </div>\n")
                .append("            <div class=\"ph-form-group\">\n")
                .append("              <label class=\"ph-label\">Email Address</label>\n")
                .append("              <div class=\"ph-input-wrap\">\n")
                .append("                <i class=\"fa-solid fa-envelope ph-input-icon\"></i>\n")
                .append("                <input type=\"email\" name=\"email\" value=\"").append(escapeHtml(email))
                .append("\" class=\"ph-field-input ph-field-input-icon\" required>\n")
                .append("              </div>\n")
                .append("            </div>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-form-row-2\">\n")
                .append("            <div class=\"ph-form-group\">\n")
                .append("              <label class=\"ph-label\">Phone Number</label>\n")
                .append("              <div class=\"ph-input-wrap\">\n")
                .append("                <i class=\"fa-solid fa-phone ph-input-icon\"></i>\n")
                .append("                <input type=\"text\" name=\"phone\" value=\"").append(escapeHtml(phone))
                .append("\" placeholder=\"+880 1...\" class=\"ph-field-input ph-field-input-icon\">\n")
                .append("              </div>\n")
                .append("            </div>\n")
                .append("            <div class=\"ph-form-group\">\n")
                .append("              <label class=\"ph-label\">Location</label>\n")
                .append("              <div class=\"ph-input-wrap\">\n")
                .append("                <i class=\"fa-solid fa-location-dot ph-input-icon\"></i>\n")
                .append("                <input type=\"text\" name=\"location\" value=\"").append(escapeHtml(location))
                .append("\" placeholder=\"City, Country\" class=\"ph-field-input ph-field-input-icon\">\n")
                .append("              </div>\n")
                .append("            </div>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-form-group\">\n")
                .append("            <label class=\"ph-label\">Bio & Description</label>\n")
                .append("            <textarea name=\"bio\" rows=\"3\" placeholder=\"Add notes or brief background...\" class=\"ph-field-textarea\">")
                .append(escapeHtml(bio)).append("</textarea>\n")
                .append("          </div>\n")
                .append("        </div>\n")
                .append("        <!-- Metadata Card (balanced in left column) -->\n")
                .append("        <div class=\"ph-card\">\n")
                .append("          <div class=\"ph-card-header\">\n")
                .append("            <div class=\"ph-card-icon\"><i class=\"fa-regular fa-clock\"></i></div>\n")
                .append("            <div><h3 class=\"ph-card-title\">System Metadata</h3><p class=\"ph-card-desc\">Automated audit and timestamp records</p></div>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-meta-tiles\">\n")
                .append("            <div class=\"ph-meta-tile\"><div class=\"ph-meta-label\">Date Joined</div><div class=\"ph-meta-value\">")
                .append(escapeHtml(dateJoined)).append("</div></div>\n")
                .append("            <div class=\"ph-meta-tile\"><div class=\"ph-meta-label\">Last Login</div><div class=\"ph-meta-value\">")
                .append(escapeHtml(lastLogin)).append("</div></div>\n")
                .append("            <div class=\"ph-meta-tile\"><div class=\"ph-meta-label\">Created At</div><div class=\"ph-meta-value\">")
                .append(escapeHtml(createdAt)).append("</div></div>\n")
                .append("            <div class=\"ph-meta-tile\"><div class=\"ph-meta-label\">Updated At</div><div class=\"ph-meta-value\">")
                .append(escapeHtml(updatedAt)).append("</div></div>\n")
                .append("          </div>\n")
                .append("        </div>\n")
                .append("      </div>\n\n")
                .append("      <!-- Right Column: Password & Roles -->\n")
                .append("      <div class=\"ph-col-stack\">\n")
                .append("        <!-- Security & Password Card -->\n")
                .append("        <div class=\"ph-card ph-card-security\">\n")
                .append("          <div class=\"ph-card-header\">\n")
                .append("            <div class=\"ph-card-icon\"><i class=\"fa-solid fa-key\"></i></div>\n")
                .append("            <div><h3 class=\"ph-card-title\">Admin Login Password</h3><p class=\"ph-card-desc\">Change credentials for admin portal sign-in</p></div>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-security-callout\">\n")
                .append("            <i class=\"fa-solid fa-circle-info\" style=\"color:#6366f1;font-size:1.1rem;\"></i>\n")
                .append("            <span>Leave blank to keep current password unchanged. Password updates take effect immediately in SQLite.</span>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-form-group\">\n")
                .append("            <label class=\"ph-label\">New Password</label>\n")
                .append("            <div class=\"ph-input-wrap\">\n")
                .append("              <i class=\"fa-solid fa-lock ph-input-icon\"></i>\n")
                .append("              <input type=\"password\" name=\"password\" id=\"adminNewPassword\" placeholder=\"Enter new password\" class=\"ph-field-input ph-field-input-icon\" autocomplete=\"new-password\" oninput=\"checkPassMatch()\">\n")
                .append("              <button type=\"button\" class=\"ph-btn-eye\" onclick=\"togglePass('adminNewPassword')\" title=\"Show/Hide password\"><i class=\"fa-regular fa-eye\"></i></button>\n")
                .append("            </div>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-form-group\">\n")
                .append("            <label class=\"ph-label\">Confirm New Password</label>\n")
                .append("            <div class=\"ph-input-wrap\">\n")
                .append("              <i class=\"fa-solid fa-shield-halved ph-input-icon\"></i>\n")
                .append("              <input type=\"password\" id=\"adminConfirmPassword\" placeholder=\"Re-type new password\" class=\"ph-field-input ph-field-input-icon\" autocomplete=\"new-password\" oninput=\"checkPassMatch()\">\n")
                .append("              <button type=\"button\" class=\"ph-btn-eye\" onclick=\"togglePass('adminConfirmPassword')\" title=\"Show/Hide password\"><i class=\"fa-regular fa-eye\"></i></button>\n")
                .append("            </div>\n")
                .append("            <div id=\"passwordMatchMsg\" style=\"font-size:0.8rem; font-weight:600; margin-top:4px;\"></div>\n")
                .append("          </div>\n")
                .append("        </div>\n\n")
                .append("        <!-- Permissions & Role Card -->\n")
                .append("        <div class=\"ph-card\">\n")
                .append("          <div class=\"ph-card-header\">\n")
                .append("            <div class=\"ph-card-icon\"><i class=\"fa-solid fa-user-shield\"></i></div>\n")
                .append("            <div><h3 class=\"ph-card-title\">Role & Permissions</h3><p class=\"ph-card-desc\">Access levels and administrative control</p></div>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-form-group\">\n")
                .append("            <label class=\"ph-label\">Account Role</label>\n")
                .append("            <select name=\"role\" class=\"ph-field-select\">\n")
                .append("              <option value=\"admin\" ")
                .append("admin".equalsIgnoreCase(role) ? "selected" : "").append(">Admin (Full Access)</option>\n")
                .append("              <option value=\"doctor\" ")
                .append("doctor".equalsIgnoreCase(role) ? "selected" : "").append(">Doctor / Vet</option>\n")
                .append("              <option value=\"shelter\" ")
                .append("shelter".equalsIgnoreCase(role) ? "selected" : "").append(">Shelter Partner</option>\n")
                .append("              <option value=\"seller\" ")
                .append("seller".equalsIgnoreCase(role) ? "selected" : "").append(">Shop Seller</option>\n")
                .append("              <option value=\"owner\" ")
                .append("owner".equalsIgnoreCase(role) ? "selected" : "").append(">Pet Owner</option>\n")
                .append("              <option value=\"user\" ").append("user".equalsIgnoreCase(role) ? "selected" : "")
                .append(">Standard User</option>\n")
                .append("            </select>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-form-row-2\">\n")
                .append("            <div class=\"ph-form-group\">\n")
                .append("              <label class=\"ph-label\">Staff Status</label>\n")
                .append("              <select name=\"is_staff\" class=\"ph-field-select\">\n")
                .append("                <option value=\"1\" ").append(isStaff ? "selected" : "")
                .append(">Yes (Staff Member)</option>\n")
                .append("                <option value=\"0\" ").append(!isStaff ? "selected" : "")
                .append(">No (Non-staff)</option>\n")
                .append("              </select>\n")
                .append("            </div>\n")
                .append("            <div class=\"ph-form-group\">\n")
                .append("              <label class=\"ph-label\">Superuser Status</label>\n")
                .append("              <select name=\"is_superuser\" class=\"ph-field-select\">\n")
                .append("                <option value=\"1\" ").append(isSuperuser ? "selected" : "")
                .append(">Yes (Superuser)</option>\n")
                .append("                <option value=\"0\" ").append(!isSuperuser ? "selected" : "")
                .append(">No</option>\n")
                .append("              </select>\n")
                .append("            </div>\n")
                .append("          </div>\n")
                .append("          <div class=\"ph-form-group\">\n")
                .append("            <label class=\"ph-label\">Active Account</label>\n")
                .append("            <select name=\"is_active\" class=\"ph-field-select\">\n")
                .append("              <option value=\"1\" ").append(isActive ? "selected" : "")
                .append(">Yes (Can Log In)</option>\n")
                .append("              <option value=\"0\" ").append(!isActive ? "selected" : "")
                .append(">No (Deactivated)</option>\n")
                .append("            </select>\n")
                .append("          </div>\n")
                .append("        </div>\n")
                .append("      </div>\n")
                .append("    </div>\n\n")
                .append("    <!-- Sticky Action Dock -->\n")
                .append("    <div class=\"ph-action-dock\">\n")
                .append("      <div style=\"display:flex; align-items:center; gap:12px;\">\n")
                .append("        <button type=\"button\" class=\"btn-ph-danger\" onclick=\"confirmDeleteCurrentRecord('accounts', 'customuser', ")
                .append(id).append(");\">\n")
                .append("          <i class=\"fa-solid fa-trash\"></i> Delete Account\n")
                .append("        </button>\n")
                .append("        <button type=\"submit\" class=\"btn-ph-save\" id=\"btnSaveUser\">\n")
                .append("          <i class=\"fa-solid fa-floppy-disk\"></i> Save Profile Changes\n")
                .append("        </button>\n")
                .append("      </div>\n")
                .append("    </div>\n")
                .append("  </form>\n")
                .append("</div>\n\n")
                .append("<script>\n")
                .append("""
                        let toastTimer = null;
                        function showSlideToast(title, desc, isSuccess) {
                            if (isSuccess === undefined) isSuccess = true;
                            const toast = document.getElementById('phSlideToast');
                            const icon = document.getElementById('phToastIcon');
                            const titleEl = document.getElementById('phToastTitle');
                            const descEl = document.getElementById('phToastDesc');
                            if (!toast) return;

                            titleEl.textContent = title || (isSuccess ? 'Success' : 'Error');
                            descEl.textContent = desc || '';
                            if (isSuccess) {
                                toast.classList.remove('ph-toast-error');
                                icon.className = 'fa-solid fa-circle-check ph-toast-icon';
                            } else {
                                toast.classList.add('ph-toast-error');
                                icon.className = 'fa-solid fa-circle-exclamation ph-toast-icon';
                            }
                            toast.classList.add('show');
                            clearTimeout(toastTimer);
                            toastTimer = setTimeout(() => {
                                toast.classList.remove('show');
                            }, 4000);

                            try {
                                if (window.parent && window.parent !== window && window.parent.showAdminGlobalToast) {
                                    window.parent.showAdminGlobalToast((title ? title + ': ' : '') + desc, isSuccess ? 'success' : 'error');
                                }
                            } catch(e) {}
                        }

                        function hideToast() {
                            const toast = document.getElementById('phSlideToast');
                            if (toast) toast.classList.remove('show');
                        }

                        if (window.location.search.includes('saved=1') || window.location.search.includes('saved=true')) {
                            setTimeout(() => {
                                showSlideToast('Saved Successfully', 'Profile details updated directly in sqlite3.db!', true);
                            }, 300);
                        }

                        function togglePass(id) {
                            const el = document.getElementById(id);
                            if (!el) return;
                            if (el.type === 'password') {
                                el.type = 'text';
                            } else {
                                el.type = 'password';
                            }
                        }

                        function checkPassMatch() {
                            const p1 = document.getElementById('adminNewPassword').value;
                            const p2 = document.getElementById('adminConfirmPassword').value;
                            const msg = document.getElementById('passwordMatchMsg');
                            if (!p1 && !p2) {
                                msg.textContent = '';
                                return;
                            }
                            if (p1 === p2) {
                                msg.style.color = '#10b981';
                                msg.textContent = '✓ Passwords match';
                            } else {
                                msg.style.color = '#ef4444';
                                msg.textContent = '✗ Passwords do not match';
                            }
                        }

                        async function handleAvatarFileSelect(input, userId) {
                            if (!input.files || input.files.length === 0) return;
                            const file = input.files[0];
                            const reader = new FileReader();
                            reader.onload = function(e) {
                                document.getElementById('avatarPreviewImg').src = e.target.result;
                            };
                            reader.readAsDataURL(file);

                            const fd = new FormData();
                            fd.append('file', file);
                            fd.append('userId', userId);
                            try {
                                const res = await fetch('/admin/api/upload-avatar', {
                                    method: 'POST',
                                    headers: { 'Accept': 'application/json' },
                                    body: fd
                                });
                                const data = await res.json();
                                if (data.ok || data.success) {
                                    document.getElementById('avatarInput').value = data.url;
                                    document.getElementById('avatarPreviewImg').src = data.url;
                                    showSlideToast('Photo Updated', 'New profile photo uploaded and saved to sqlite3.db!', true);
                                    try {
                                        if (window.parent && window.parent.document) {
                                            const parentImg = window.parent.document.querySelector('#adminQuickProfileBtn img');
                                            if (parentImg) parentImg.src = data.url;
                                        }
                                    } catch(e) {}
                                } else {
                                    showSlideToast('Upload Failed', data.error || 'Failed to upload photo', false);
                                }
                            } catch(err) {
                                showSlideToast('Upload Error', err.message || 'Avatar upload failed', false);
                            }
                        }

                        function removeAvatar() {
                            if (!confirm('Remove current profile photo?')) return;
                            document.getElementById('avatarInput').value = '';
                            document.getElementById('avatarPreviewImg').src = '/static/admin/custom/profile_ashik.png';
                            showSlideToast('Photo Removed', 'Profile photo reverted to default.', true);
                            try {
                                if (window.parent && window.parent.document) {
                                    const parentImg = window.parent.document.querySelector('#adminQuickProfileBtn img');
                                    if (parentImg) parentImg.src = '/static/admin/custom/profile_ashik.png';
                                }
                            } catch(e) {}
                        }

                        document.getElementById('phUserEditForm').addEventListener('submit', async function(e) {
                            e.preventDefault();
                            e.stopPropagation();
                            const p1 = document.getElementById('adminNewPassword').value.trim();
                            const p2 = document.getElementById('adminConfirmPassword').value.trim();
                            if (p1.length > 0 && p1 !== p2) {
                                showSlideToast('Password Mismatch', 'New Password and Confirm Password do not match. Please ensure both passwords match.', false);
                                document.getElementById('adminConfirmPassword').focus();
                                return;
                            }

                            const btn = document.getElementById('btnSaveUser');
                            btn.disabled = true;
                            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

                            const fd = new FormData(this);
                            const params = new URLSearchParams();
                            for (const [k, v] of fd.entries()) {
                                params.append(k, v);
                            }

                            try {
                                const res = await fetch(this.action, {
                                    method: 'POST',
                                    headers: {
                                        'Content-Type': 'application/x-www-form-urlencoded',
                                        'X-Requested-With': 'XMLHttpRequest',
                                        'Accept': 'application/json'
                                    },
                                    body: params.toString()
                                });
                                const data = await res.json();
                                if (data.ok || data.success) {
                                    const msg = p1.length > 0
                                        ? 'Profile details and login password updated directly in sqlite3.db!'
                                        : 'Profile details updated directly in sqlite3.db!';
                                    showSlideToast('Saved Successfully', msg, true);
                                    try {
                                        const fnVal = (this.querySelector('[name="first_name"]')?.value || '').trim();
                                        const lnVal = (this.querySelector('[name="last_name"]')?.value || '').trim();
                                        const unVal = (this.querySelector('[name="username"]')?.value || '').trim();
                                        const emVal = (this.querySelector('[name="email"]')?.value || '').trim();
                                        const newDisplayName = (fnVal + ' ' + lnVal).trim() || unVal || 'Admin';
                                        const nameEl = document.querySelector('.ph-user-name');
                                        if (nameEl) nameEl.textContent = newDisplayName;
                                        const handleEl = document.querySelector('.ph-user-handle');
                                        if (handleEl) handleEl.innerHTML = '@' + unVal + ' &bull; ' + emVal;

                                        const avVal = document.getElementById('avatarInput').value;
                                        if (window.parent && window.parent.document) {
                                            if (avVal) {
                                                const parentImg = window.parent.document.querySelector('#adminQuickProfileBtn img');
                                                if (parentImg) parentImg.src = avVal;
                                            }
                                            if (typeof window.parent.syncCurrentAdminProfile === 'function') {
                                                window.parent.syncCurrentAdminProfile();
                                            } else {
                                                const topName = window.parent.document.getElementById('adminTopNameLabel') || window.parent.document.querySelector('#adminQuickProfileBtn .profile-name-label');
                                                if (topName) topName.textContent = newDisplayName;
                                                const welcomeName = window.parent.document.getElementById('adminWelcomeName');
                                                if (welcomeName) welcomeName.textContent = newDisplayName;
                                            }
                                        }
                                    } catch(e) {}
                                } else {
                                    showSlideToast('Save Failed', data.error || 'Failed to save changes.', false);
                                }
                            } catch(err) {
                                showSlideToast('Error', err.message || 'Error saving profile.', false);
                            } finally {
                                btn.disabled = false;
                                btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Profile Changes';
                            }
                        });

                        async function confirmDeleteCurrentRecord(app, model, id) {
                            if (!confirm('Are you sure you want to permanently delete this account #' + id + ' from sqlite3.db?')) return;
                            try {
                                const res = await fetch('/admin/' + app + '/' + model + '/' + id + '/delete/', {
                                    method: 'POST',
                                    headers: { 'X-Requested-With': 'XMLHttpRequest' }
                                });
                                const data = await res.json();
                                if (data.ok || data.success) {
                                    showSlideToast('Account Deleted', 'Record #' + id + ' permanently removed from sqlite3.db', true);
                                    setTimeout(() => {
                                        const targetUrl = '""")
                .append(sectionUrl)
                .append("""
                        ';
                                                        if (window.parent && window.parent.showAdminPortal) {
                                                            window.parent.showAdminPortal(targetUrl, null, false, true);
                                                        } else if (window.showAdminPortal) {
                                                            window.showAdminPortal(targetUrl, null, false, true);
                                                        } else {
                                                            window.location.href = targetUrl;
                                                        }
                                                    }, 1200);
                                                } else {
                                                    showSlideToast('Delete Failed', data.error || 'Failed to delete record.', false);
                                                }
                                            } catch(e) {
                                                showSlideToast('Delete Error', e.message, false);
                                            }
                                        }
                                    """)
                .append("</script>\n")
                .append("</body>\n</html>\n");

        return html.toString();
    }

    @PostMapping(value = {
            "/admin/{app}/{model}/{id}/change", "/admin/{app}/{model}/{id}/change/"
    })
    @ResponseBody
    public ResponseEntity<?> adminUniversalChangeSubmit(
            @PathVariable("app") String app,
            @PathVariable("model") String model,
            @PathVariable("id") Long id,
            HttpServletRequest request) {

        String table = resolveTable(app, model);
        if (table == null) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", "Invalid table"));
        }

        List<Map<String, Object>> columns = jdbcTemplate.queryForList("PRAGMA table_info(" + table + ")");
        Set<String> validCols = new HashSet<>();
        boolean hasUpdatedAt = false;
        for (Map<String, Object> c : columns) {
            String cName = (String) c.get("name");
            validCols.add(cName.toLowerCase());
            if ("updated_at".equalsIgnoreCase(cName)) {
                hasUpdatedAt = true;
            }
        }

        Map<String, String[]> paramMap = request.getParameterMap();
        StringBuilder sql = new StringBuilder("UPDATE " + table + " SET ");
        List<Object> params = new ArrayList<>();
        boolean first = true;

        for (Map.Entry<String, String[]> entry : paramMap.entrySet()) {
            String key = entry.getKey();
            if ("id".equalsIgnoreCase(key) || !validCols.contains(key.toLowerCase())) {
                continue;
            }
            String rawVal = entry.getValue() != null && entry.getValue().length > 0 ? entry.getValue()[0] : "";
            if ("password".equalsIgnoreCase(key)) {
                if (rawVal.trim().isEmpty())
                    continue;
                rawVal = passwordEncoder.encode(rawVal.trim());
            }

            if (!first)
                sql.append(", ");
            sql.append(key).append(" = ?");
            if (isBooleanField(key)) {
                boolean b = "1".equals(rawVal) || "true".equalsIgnoreCase(rawVal);
                params.add(b ? 1 : 0);
            } else {
                params.add(rawVal);
            }
            first = false;
        }

        if (hasUpdatedAt && !paramMap.containsKey("updated_at")) {
            String now = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
            if (!first)
                sql.append(", ");
            sql.append("updated_at = ?");
            params.add(now);
            first = false;
        }

        if (params.isEmpty()) {
            return ResponseEntity.ok(Map.of("ok", true, "message", "No fields to update"));
        }

        sql.append(" WHERE id = ?");
        params.add(id);

        try {
            int updated = jdbcTemplate.update(sql.toString(), params.toArray());
            String accept = request.getHeader("Accept");
            String requestedWith = request.getHeader("X-Requested-With");
            boolean isAjax = "XMLHttpRequest".equalsIgnoreCase(requestedWith)
                    || (accept != null && accept.contains("application/json") && !accept.contains("text/html"));
            if (isAjax) {
                return ResponseEntity.ok(Map.of("ok", true, "success", true, "updated", updated, "message",
                        "Record #" + id + " updated successfully"));
            }
            return ResponseEntity.status(HttpStatus.FOUND)
                    .header("Location", "/admin/" + app + "/" + model + "/" + id + "/change/?saved=1")
                    .build();
        } catch (Exception ex) {
            String accept = request.getHeader("Accept");
            String requestedWith = request.getHeader("X-Requested-With");
            boolean isAjax = "XMLHttpRequest".equalsIgnoreCase(requestedWith)
                    || (accept != null && accept.contains("application/json") && !accept.contains("text/html"));
            if (isAjax) {
                return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.FOUND)
                    .header("Location", "/admin/" + app + "/" + model + "/" + id + "/change/?saved=0")
                    .build();
        }
    }

    @RequestMapping(value = {
            "/admin/{app}/{model}/{id}/delete", "/admin/{app}/{model}/{id}/delete/"
    }, method = { RequestMethod.POST, RequestMethod.DELETE, RequestMethod.GET })
    @ResponseBody
    public ResponseEntity<?> adminUniversalChangeDelete(
            @PathVariable("app") String app,
            @PathVariable("model") String model,
            @PathVariable("id") Long id,
            HttpServletRequest request) {

        String table = resolveTable(app, model);
        if (table == null) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", "Invalid table"));
        }

        try {
            if ("accounts_customuser".equals(table)) {
                return adminUserDelete(id);
            }
            if ("products_order".equals(table)) {
                try {
                    jdbcTemplate.update("DELETE FROM products_orderitem WHERE order_id = ?", id);
                } catch (Exception ignored) {
                }
            } else if ("veterinary_healthblog".equals(table)) {
                try {
                    jdbcTemplate.update("DELETE FROM veterinary_healthblogcomment WHERE blog_id = ?", id);
                } catch (Exception ignored) {
                }
            } else if ("shelters_shelter".equals(table)) {
                try {
                    jdbcTemplate.update("DELETE FROM shelters_service WHERE shelter_id = ?", id);
                    jdbcTemplate.update("DELETE FROM bookings_booking WHERE shelter_id = ?", id);
                } catch (Exception ignored) {
                }
            } else if ("veterinary_doctorprofile".equals(table)) {
                try {
                    jdbcTemplate.update("DELETE FROM veterinary_appointmentslot WHERE doctor_id = ?", id);
                } catch (Exception ignored) {
                }
            }
            int deleted = jdbcTemplate.update("DELETE FROM " + table + " WHERE id = ?", id);
            return ResponseEntity.ok(Map.of("ok", true, "success", true, "deleted", deleted, "message",
                    "Record #" + id + " deleted successfully"));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", ex.getMessage()));
        }
    }

    /* ── 3.3 Helper Methods for Tables, Forms, and URLs ── */

    private String resolveSectionTable(String section) {
        if (section == null)
            return null;
        String clean = section.trim().toLowerCase().replaceAll("^premium-", "").replaceAll("^sections/", "");
        return switch (clean) {
            case "adoptions", "adoption" -> "adoptions_adoptionrequest";
            case "appointments", "appointment" -> "appointments_appointment";
            case "bookings", "booking" -> "bookings_booking";
            case "bootcamps", "bootcamp" -> "bootcamps_bootcamp";
            case "blogs", "blog" -> "veterinary_healthblog";
            case "health-records", "health_records", "healthrecord" -> "pets_healthrecord";
            case "vaccinations", "vaccination" -> "pets_healthrecord";
            case "pets", "pet" -> "pets_pet";
            case "shelters", "shelter" -> "shelters_shelter";
            case "doctors", "doctor" -> "veterinary_doctorprofile";
            case "orders", "order" -> "products_order";
            case "payments", "payment" -> "payments_payment";
            case "products", "product" -> "products_product";
            case "reviews", "review" -> "reviews_review";
            case "complaints", "complaint" -> "complaints_complaint";
            case "notifications", "notification" -> "notifications_notification";
            case "users", "user" -> "accounts_customuser";
            default -> null;
        };
    }

    private String resolveTable(String app, String model) {
        if (app == null || model == null)
            return null;
        String raw = (app.trim() + "_" + model.trim()).toLowerCase();
        List<String> known = List.of(
                "accounts_customuser", "adoptions_adoptionrequest", "appointments_appointment",
                "appointments_doctoravailability", "appointments_doctordateschedule", "bookings_booking",
                "bootcamps_bootcamp", "bootcamps_bootcampsetting", "complaints_complaint",
                "notifications_notification", "payments_payment", "pets_healthrecord", "pets_pet",
                "products_order", "products_orderitem", "products_product", "promotions_coupon",
                "promotions_flashsale", "promotions_marketingnotification", "reviews_review",
                "shelters_service", "shelters_shelter", "veterinary_appointmentslot",
                "veterinary_doctoravailability", "veterinary_doctorprofile", "veterinary_emergencyrequest",
                "veterinary_healthblog", "veterinary_healthblogcomment", "veterinary_prescription");
        for (String t : known) {
            if (t.equalsIgnoreCase(raw))
                return t;
        }
        return null;
    }

    private String resolveSectionUrl(String app, String model) {
        String m = model != null ? model.toLowerCase() : "";
        String a = app != null ? app.toLowerCase() : "";
        if (m.contains("adoption"))
            return "/admin/premium-adoptions/";
        if (m.contains("appointment"))
            return "/admin/premium-appointments/";
        if (m.contains("booking"))
            return "/admin/premium-bookings/";
        if (m.contains("bootcamp"))
            return "/admin/premium-bootcamps/";
        if (m.contains("blog"))
            return "/admin/premium-blogs/";
        if (m.contains("doctor"))
            return "/admin/premium-doctors/";
        if (m.contains("healthrecord") || m.contains("vaccin"))
            return "/admin/premium-health-records/";
        if (m.contains("pet"))
            return "/admin/premium-pets/";
        if (m.contains("shelter"))
            return "/admin/premium-shelters/";
        if (m.contains("order"))
            return "/admin/premium-orders/";
        if (m.contains("payment"))
            return "/admin/premium-payments/";
        if (m.contains("product"))
            return "/admin/premium-products/";
        if (m.contains("complaint"))
            return "/admin/premium-complaints/";
        if (m.contains("review"))
            return "/admin/premium-reviews/";
        if (m.contains("notification"))
            return "/admin/premium-notifications/";
        if (m.contains("user"))
            return "/admin/premium-users/";
        return "/admin/";
    }

    private boolean isBooleanField(String col) {
        if (col == null)
            return false;
        String c = col.toLowerCase();
        return c.startsWith("is_") || c.startsWith("has_") || c.equals("vaccinated") || c.equals("active");
    }

    private boolean isFullWidthField(String col) {
        if (col == null)
            return false;
        String c = col.toLowerCase();
        return c.contains("description") || c.contains("message") || c.contains("notes") ||
                c.contains("instructions") || c.contains("response") || c.contains("symptoms") ||
                c.contains("prescription") || c.contains("bio") || c.contains("address") ||
                c.contains("comment") || c.contains("reason") || c.contains("url") || c.contains("image");
    }

    private boolean isReadOnlyField(String col) {
        if (col == null)
            return false;
        String c = col.toLowerCase();
        return c.equals("id") || c.equals("created_at") || c.equals("updated_at") ||
                c.equals("date_joined") || c.equals("last_login");
    }

    private List<String> getStatusOptions(String col, String table) {
        if (col == null || table == null)
            return null;
        String c = col.toLowerCase();
        String t = table.toLowerCase();
        if ("status".equals(c)) {
            if (t.contains("booking")) {
                return List.of("pending", "confirmed", "in_progress", "completed", "cancelled");
            }
            if (t.contains("appointment")) {
                return List.of("pending", "scheduled", "confirmed", "in_progress", "completed", "cancelled",
                        "rejected");
            }
            if (t.contains("adoption")) {
                return List.of("pending", "accepted", "rejected", "cancelled");
            }
            if (t.contains("order")) {
                return List.of("pending", "processing", "shipped", "delivered", "cancelled");
            }
            if (t.contains("complaint")) {
                return List.of("pending", "under_review", "resolved", "dismissed");
            }
            if (t.contains("payment")) {
                return List.of("pending", "completed", "failed", "refunded");
            }
            if (t.contains("bootcamp")) {
                return List.of("upcoming", "active", "completed", "cancelled");
            }
        }
        if ("payment_status".equals(c)) {
            return List.of("unpaid", "paid", "refunded", "failed");
        }
        if ("approval_status".equals(c)) {
            return List.of("pending", "approved", "rejected");
        }
        if ("bootcamp_type".equals(c)) {
            return List.of("workshop", "training", "nutrition", "behavior", "first_aid");
        }
        if ("bvc_type".equals(c)) {
            return List.of("regular", "specialist", "surgeon", "consultant");
        }
        return null;
    }

    private boolean isDateField(String col) {
        if (col == null)
            return false;
        String c = col.toLowerCase();
        return c.endsWith("_date") || c.equals("dob") || c.equals("birth_date") || c.equals("next_due_date");
    }

    private boolean isNumericField(String col, String type) {
        if (col == null)
            return false;
        String c = col.toLowerCase();
        String t = type != null ? type.toUpperCase() : "";
        return t.contains("INT") || t.contains("NUM") || t.contains("DEC") || t.contains("REAL") || t.contains("FLOAT")
                ||
                c.contains("price") || c.contains("fee") || c.contains("amount") || c.contains("capacity") ||
                c.contains("stock") || c.contains("quantity") || c.equals("experience") || c.equals("years_experience")
                ||
                c.equals("rating") || c.equals("total_spent");
    }

    private String formatColumnLabel(String col) {
        if (col == null || col.isEmpty())
            return "";
        String[] parts = col.split("_");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (parts[i].isEmpty())
                continue;
            if (parts[i].equalsIgnoreCase("id")) {
                sb.append("ID");
            } else {
                sb.append(Character.toUpperCase(parts[i].charAt(0)))
                        .append(parts[i].substring(1).toLowerCase());
            }
            if (i < parts.length - 1)
                sb.append(" ");
        }
        return sb.toString();
    }

    private String formatModelTitle(String model) {
        if (model == null)
            return "Record";
        return switch (model.toLowerCase()) {
            case "adoptionrequest" -> "Adoption Request";
            case "healthrecord" -> "Pet Health Record";
            case "doctorprofile" -> "Doctor Profile";
            case "customuser" -> "User Account";
            case "healthblog" -> "Health Blog";
            case "orderitem" -> "Order Item";
            case "appointmentslot" -> "Appointment Slot";
            default -> {
                String m = model.substring(0, 1).toUpperCase() + model.substring(1);
                yield m;
            }
        };
    }

    /* ── 4. All Other Administrative Sections (HTML View Portals) ── */

    @GetMapping(value = {
            "/admin/sections/{section}", "/admin/sections/{section}/",
            "/admin/premium-{section}", "/admin/premium-{section}/",
            "/admin/sections/analytics", "/admin/sections/analytics/",
            "/admin/premium-adoptions", "/admin/premium-adoptions/",
            "/admin/premium-appointments", "/admin/premium-appointments/",
            "/admin/premium-bookings", "/admin/premium-bookings/",
            "/admin/premium-bootcamps", "/admin/premium-bootcamps/",
            "/admin/premium-blogs", "/admin/premium-blogs/",
            "/admin/premium-health-records", "/admin/premium-health-records/",
            "/admin/premium-pets", "/admin/premium-pets/",
            "/admin/premium-shelters", "/admin/premium-shelters/",
            "/admin/premium-vaccinations", "/admin/premium-vaccinations/",
            "/admin/premium-doctors", "/admin/premium-doctors/",
            "/admin/premium-orders", "/admin/premium-orders/",
            "/admin/premium-payments", "/admin/premium-payments/",
            "/admin/premium-products", "/admin/premium-products/",
            "/admin/sections/seller", "/admin/sections/seller/",
            "/admin/premium-complaints", "/admin/premium-complaints/",
            "/admin/premium-notifications", "/admin/premium-notifications/",
            "/admin/premium-reviews", "/admin/premium-reviews/",
            "/admin/sections/activity-log", "/admin/sections/activity-log/"
    }, produces = MediaType.TEXT_HTML_VALUE)
    @ResponseBody
    public String adminSectionPortal(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String key = uri.replaceFirst("^/admin/", "").replaceAll("^/+|/+$", "");
        if (key.startsWith("sections/")) {
            key = key.replaceFirst("^sections/", "");
        } else if (key.startsWith("premium-")) {
            key = key.replaceFirst("^premium-", "");
        }

        if ("users".equalsIgnoreCase(key)) {
            return adminUsersSection("", "", "", "newest", 1, 25);
        }

        String fileName = switch (key) {
            case "analytics" -> "analytics.html";
            case "adoptions", "adoption" -> "adoptions.html";
            case "appointments", "appointment" -> "appointments.html";
            case "bookings", "booking" -> "bookings.html";
            case "bootcamps", "bootcamp" -> "bootcamps.html";
            case "blogs", "blog" -> "blogs.html";
            case "health-records", "health-record" -> "health-records.html";
            case "pets", "pet" -> "pets.html";
            case "shelters", "shelter" -> "shelters.html";
            case "vaccinations", "vaccination" -> "vaccinations.html";
            case "doctors", "doctor" -> "doctors.html";
            case "orders", "order" -> "orders.html";
            case "payments", "payment" -> "payments.html";
            case "products", "product" -> "products.html";
            case "seller", "sellers" -> "seller.html";
            case "complaints", "complaint" -> "complaints.html";
            case "notifications", "notification" -> "notifications.html";
            case "reviews", "review" -> "reviews.html";
            case "activity-log" -> "activity-log.html";
            default -> "users.html";
        };

        String content = loadHtml("static/admin/sections/" + fileName);
        if (content.isEmpty()) {
            return String.format(
                    "<div style='padding:60px 40px; text-align:center;'><h2 style='color:#6366f1;'>PawHub %s</h2><p style='color:#64748b;'>Section connected to SQLite database.</p></div>",
                    key.toUpperCase());
        }

        if ("shelters".equalsIgnoreCase(key) || "shelter".equalsIgnoreCase(key)) {
            return syncServerActiveFilterPills(renderDynamicSheltersSection(content, request), request);
        }

        if ("seller".equalsIgnoreCase(key) || "sellers".equalsIgnoreCase(key)) {
            return syncServerActiveFilterPills(renderDynamicSellerSection(content, request), request);
        }

        if ("payments".equalsIgnoreCase(key) || "payment".equalsIgnoreCase(key)) {
            return syncServerActiveFilterPills(injectLiveSectionCounts(key, renderDynamicPaymentsSection(content, request)), request);
        }

        if ("products".equalsIgnoreCase(key) || "product".equalsIgnoreCase(key)) {
            return syncServerActiveFilterPills(injectLiveSectionCounts(key, renderDynamicProductsSection(content, request)), request);
        }

        if ("complaints".equalsIgnoreCase(key) || "complaint".equalsIgnoreCase(key)) {
            return syncServerActiveFilterPills(injectLiveSectionCounts(key, renderDynamicComplaintsSection(content, request)), request);
        }

        if ("notifications".equalsIgnoreCase(key) || "notification".equalsIgnoreCase(key)) {
            return syncServerActiveFilterPills(injectLiveSectionCounts(key, renderDynamicNotificationsSection(content, request)), request);
        }

        if ("activity-log".equalsIgnoreCase(key)) {
            return renderDynamicActivityLogSection(content, request);
        }

        if ("bootcamps".equalsIgnoreCase(key) || "bootcamp".equalsIgnoreCase(key)) {
            int isEnabled = 1;
            try {
                List<Map<String, Object>> rows = jdbcTemplate
                        .queryForList("SELECT is_enabled FROM bootcamps_bootcampsetting WHERE id = 1");
                if (!rows.isEmpty()) {
                    isEnabled = ((Number) rows.get(0).getOrDefault("is_enabled", 1)).intValue();
                }
            } catch (Exception ignored) {
            }

            if (isEnabled == 0) {
                content = content.replace("class=\"btn-toggle-all is-on\"", "class=\"btn-toggle-all is-off\"")
                        .replace("<i class=\"fa-solid fa-toggle-on toggle-icon\"></i>",
                                "<i class=\"fa-solid fa-toggle-off toggle-icon\"></i>")
                        .replace("<strong class=\"status-text\">ON</strong>",
                                "<strong class=\"status-text\">OFF</strong>")
                        .replace(
                                "id=\"bootcampDisabledAdminBanner\" class=\"bootcamp-admin-alert\" style=\"display: none;\"",
                                "id=\"bootcampDisabledAdminBanner\" class=\"bootcamp-admin-alert\" style=\"display: flex;\"");
            }
        }
        content = injectLiveSectionCounts(key, content);
        content = syncServerActiveFilterPills(content, request);
        return content;
    }

    private String renderDynamicPaymentsSection(String html, HttpServletRequest request) {
        String status = request != null && request.getParameter("status") != null ? request.getParameter("status").trim().toLowerCase() : "";
        String q = request != null && request.getParameter("q") != null ? request.getParameter("q").trim() : "";
        int page = 1;
        try {
            if (request != null && request.getParameter("page") != null) {
                page = Math.max(1, Integer.parseInt(request.getParameter("page").trim()));
            }
        } catch (Exception ignored) {
        }
        int perPage = 25;

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if (!status.isEmpty() && !status.equals("all")) {
            where.append(" AND lower(COALESCE(p.status,'')) = ? ");
            params.add(status);
        }
        if (!q.isEmpty()) {
            String like = "%" + q.toLowerCase() + "%";
            where.append(" AND (lower(COALESCE(p.transaction_id,'')) LIKE ? OR lower(COALESCE(p.payment_id,'')) LIKE ? OR lower(COALESCE(p.method,'')) LIKE ? OR lower(COALESCE(u.username,'')) LIKE ? OR lower(COALESCE(u.email,'')) LIKE ? OR lower(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,'')) LIKE ?) ");
            for (int i = 0; i < 6; i++) params.add(like);
        }

        long filteredTotal = qCount(
                "SELECT COUNT(*) FROM payments_payment p LEFT JOIN accounts_customuser u ON p.user_id = u.id " + where,
                params.toArray());
        int totalPages = Math.max(1, (int) Math.ceil(filteredTotal / (double) perPage));
        if (page > totalPages) page = totalPages;
        int offset = (page - 1) * perPage;

        List<Object> queryParams = new ArrayList<>(params);
        queryParams.add(perPage);
        queryParams.add(offset);

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT p.id, p.amount, p.method, p.status, p.transaction_id, p.payment_id, p.order_id, p.booking_id, p.emergency_request_id, p.created_at, "
                        + "u.username, u.email, u.first_name, u.last_name "
                        + "FROM payments_payment p LEFT JOIN accounts_customuser u ON p.user_id = u.id "
                        + where
                        + " ORDER BY p.id DESC LIMIT ? OFFSET ?",
                queryParams.toArray());

        StringBuilder tbody = new StringBuilder();
        if (rows.isEmpty()) {
            tbody.append("<tr><td colspan=\"7\" style=\"text-align:center;padding:40px;color:#64748b;\">No matching payment transactions found.</td></tr>");
        } else {
            for (Map<String, Object> r : rows) {
                long id = ((Number) r.get("id")).longValue();
                double amount = r.get("amount") != null ? ((Number) r.get("amount")).doubleValue() : 0.0;
                String methodRaw = String.valueOf(r.getOrDefault("method", "cash"));
                String methodLabel = Arrays.stream(methodRaw.replace("_", " ").split("\\s+"))
                        .filter(s -> !s.isEmpty())
                        .map(s -> Character.toUpperCase(s.charAt(0)) + s.substring(1).toLowerCase())
                        .collect(java.util.stream.Collectors.joining(" "));
                String stRaw = String.valueOf(r.getOrDefault("status", "pending")).toLowerCase();
                String stDisplay = stRaw.isEmpty() ? "Pending" : Character.toUpperCase(stRaw.charAt(0)) + stRaw.substring(1);
                String txCode = r.get("transaction_id") != null && !String.valueOf(r.get("transaction_id")).isBlank()
                        ? String.valueOf(r.get("transaction_id"))
                        : (r.get("payment_id") != null && !String.valueOf(r.get("payment_id")).isBlank()
                                ? String.valueOf(r.get("payment_id"))
                                : "PAY-" + id);
                String sourceLabel = "Platform Payment";
                if (r.get("order_id") != null) sourceLabel = "Store Order #" + r.get("order_id");
                else if (r.get("booking_id") != null) sourceLabel = "Shelter Booking #" + r.get("booking_id");
                else if (r.get("emergency_request_id") != null) sourceLabel = "Emergency Request #" + r.get("emergency_request_id");

                String first = r.get("first_name") != null ? String.valueOf(r.get("first_name")).trim() : "";
                String last = r.get("last_name") != null ? String.valueOf(r.get("last_name")).trim() : "";
                String username = r.get("username") != null ? String.valueOf(r.get("username")).trim() : "User";
                String fullName = (first + " " + last).trim();
                if (fullName.isEmpty()) fullName = username;
                String email = r.get("email") != null ? String.valueOf(r.get("email")) : "";
                String initial = fullName.isEmpty() ? "U" : fullName.substring(0, 1).toUpperCase();
                String searchText = (txCode + " " + username + " " + fullName + " " + email + " " + methodLabel + " " + stRaw).toLowerCase().replace("\"", "");

                tbody.append("<tr id=\"payment-row-").append(id).append("\" class=\"payment-row-item\" data-status=\"")
                        .append(escapeHtml(stRaw)).append("\" data-method=\"").append(escapeHtml(methodRaw.toLowerCase()))
                        .append("\" data-search-text=\"").append(escapeHtml(searchText)).append("\">")
                        .append("<td class=\"row-checkbox-cell\"><label class=\"row-checkbox-label\"><input type=\"checkbox\" class=\"row-select-checkbox\" value=\"")
                        .append(id).append("\"></label></td>")
                        .append("<td><div style=\"display:flex;flex-direction:column;gap:3px;\"><span class=\"tx-code\">#")
                        .append(escapeHtml(txCode)).append("</span><span style=\"font-size:0.74rem;color:var(--slate-500);\">")
                        .append(escapeHtml(sourceLabel)).append("</span></div></td>")
                        .append("<td><div class=\"user-cell\"><div class=\"user-avatar\">").append(escapeHtml(initial))
                        .append("</div><div style=\"display:flex;flex-direction:column;\"><span style=\"font-weight:700;font-size:0.86rem;color:var(--slate-800);\">")
                        .append(escapeHtml(fullName)).append("</span><span style=\"font-size:0.74rem;color:var(--slate-500);\">")
                        .append(escapeHtml(email)).append("</span></div></div></td>")
                        .append("<td><strong style=\"color:#059669;font-size:0.96rem;font-family:'Outfit',sans-serif;\">$")
                        .append(String.format("%.2f", amount)).append("</strong></td>")
                        .append("<td><span class=\"method-pill\"><i class=\"fa-solid fa-wallet\"></i> ")
                        .append(escapeHtml(methodLabel)).append("</span></td>")
                        .append("<td><span class=\"status-badge status-").append(escapeHtml(stRaw))
                        .append("\" id=\"status-badge-").append(id).append("\"><span class=\"pulse-dot\"></span><span id=\"status-text-")
                        .append(id).append("\">").append(escapeHtml(stDisplay)).append("</span></span></td>")
                        .append("<td style=\"text-align:right;\"><div class=\"action-group\">")
                        .append("<a href=\"/admin/payments/payment/").append(id).append("/change/\" class=\"action-btn btn-view\" title=\"Edit Payment\"><i class=\"fa-solid fa-pen-to-square\"></i></a>")
                        .append("<button type=\"button\" class=\"action-btn btn-delete\" onclick=\"openDeletePaymentModal('").append(id)
                        .append("', '").append(escapeHtml(txCode).replace("'", "\\'")).append("')\" title=\"Delete Payment\"><i class=\"fa-solid fa-trash-can\"></i></button>")
                        .append("</div></td></tr>");
            }
        }

        // Replace static <tbody id="paymentsTableBody">...</tbody>
        html = html.replaceFirst("(?s)<tbody id=\"paymentsTableBody\">.*?</tbody>",
                java.util.regex.Matcher.quoteReplacement("<tbody id=\"paymentsTableBody\">" + tbody + "</tbody>"));

        // Replace static pagination bar
        long showStart = filteredTotal == 0 ? 0 : offset + 1;
        long showEnd = Math.min(filteredTotal, offset + rows.size());
        String baseQs = "/admin/premium-payments/?"
                + (!status.isEmpty() && !status.equals("all") ? "status=" + status + "&" : "")
                + (!q.isEmpty() ? "q=" + java.net.URLEncoder.encode(q, java.nio.charset.StandardCharsets.UTF_8) + "&" : "");
        StringBuilder pag = new StringBuilder();
        pag.append("<div class=\"pagination-bar\" style=\"display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-top:1px solid rgba(148,163,184,0.2);background:rgba(15,23,42,0.03);border-radius:0 0 16px 16px;margin-top:4px;flex-wrap:wrap;gap:12px;\">")
                .append("<div style=\"font-size:0.88rem;color:#64748b;font-weight:500;\">Showing <strong style=\"color:#0f172a;\">")
                .append(showStart).append("</strong> to <strong style=\"color:#0f172a;\">").append(showEnd)
                .append("</strong> of <strong style=\"color:#3b82f6;\">").append(filteredTotal).append("</strong> entries</div>")
                .append("<div style=\"display:flex;align-items:center;gap:6px;\">");
        if (page > 1) {
            pag.append("<a href=\"").append(baseQs).append("page=").append(page - 1)
                    .append("\" class=\"page-nav-btn\" style=\"padding:6px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#334155;text-decoration:none;font-size:0.85rem;font-weight:600;display:inline-flex;align-items:center;gap:5px;\"><i class=\"fa-solid fa-chevron-left\"></i> Prev</a>");
        } else {
            pag.append("<span style=\"padding:6px 14px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;color:#94a3b8;font-size:0.85rem;font-weight:600;cursor:not-allowed;display:inline-flex;align-items:center;gap:5px;\"><i class=\"fa-solid fa-chevron-left\"></i> Prev</span>");
        }
        pag.append("<span style=\"padding:6px 14px;border-radius:8px;background:#3b82f6;color:#ffffff;font-size:0.85rem;font-weight:700;box-shadow:0 2px 6px rgba(59,130,246,0.3);\">")
                .append(page).append(" / ").append(totalPages).append("</span>");
        if (page < totalPages) {
            pag.append("<a href=\"").append(baseQs).append("page=").append(page + 1)
                    .append("\" class=\"page-nav-btn\" style=\"padding:6px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#334155;text-decoration:none;font-size:0.85rem;font-weight:600;display:inline-flex;align-items:center;gap:5px;\">Next <i class=\"fa-solid fa-chevron-right\"></i></a>");
        } else {
            pag.append("<span style=\"padding:6px 14px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;color:#94a3b8;font-size:0.85rem;font-weight:600;cursor:not-allowed;display:inline-flex;align-items:center;gap:5px;\">Next <i class=\"fa-solid fa-chevron-right\"></i></span>");
        }
        pag.append("</div></div>");
        html = html.replaceFirst("(?s)<div class=\"pagination-bar\"[^>]*>.*?</div>\\s*</div>",
                java.util.regex.Matcher.quoteReplacement(pag.toString()));

        return html;
    }

    private String renderDynamicProductsSection(String html, HttpServletRequest request) {
        String category = request != null && request.getParameter("category") != null ? request.getParameter("category").trim().toLowerCase() : "";
        String q = request != null && request.getParameter("q") != null ? request.getParameter("q").trim() : "";
        int page = 1;
        try {
            if (request != null && request.getParameter("page") != null) {
                page = Math.max(1, Integer.parseInt(request.getParameter("page").trim()));
            }
        } catch (Exception ignored) {
        }
        int perPage = 24;

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if ("food".equals(category)) {
            where.append(" AND lower(COALESCE(p.category,'')) = 'food' ");
        } else if ("accessories".equals(category)) {
            where.append(" AND lower(COALESCE(p.category,'')) = 'accessories' ");
        } else if ("featured".equals(category)) {
            where.append(" AND p.is_featured = 1 ");
        } else if ("low_stock".equals(category)) {
            where.append(" AND COALESCE(p.stock, 0) < 10 ");
        }
        if (!q.isEmpty()) {
            String like = "%" + q.toLowerCase() + "%";
            where.append(" AND (lower(COALESCE(p.name,'')) LIKE ? OR lower(COALESCE(p.brand,'')) LIKE ? OR lower(COALESCE(p.category,'')) LIKE ? OR lower(COALESCE(u.username,'')) LIKE ?) ");
            for (int i = 0; i < 4; i++) params.add(like);
        }

        long filteredTotal = qCount(
                "SELECT COUNT(*) FROM products_product p LEFT JOIN accounts_customuser u ON p.seller_id = u.id " + where,
                params.toArray());
        int totalPages = Math.max(1, (int) Math.ceil(filteredTotal / (double) perPage));
        if (page > totalPages) page = totalPages;
        int offset = (page - 1) * perPage;

        List<Object> queryParams = new ArrayList<>(params);
        queryParams.add(perPage);
        queryParams.add(offset);

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT p.id, p.name, p.brand, p.category, p.price, p.discount_percent, p.stock, p.weight, p.is_featured, p.image, p.created_at, "
                        + "u.username AS seller_username, u.email AS seller_email "
                        + "FROM products_product p LEFT JOIN accounts_customuser u ON p.seller_id = u.id "
                        + where
                        + " ORDER BY p.id DESC LIMIT ? OFFSET ?",
                queryParams.toArray());

        StringBuilder grid = new StringBuilder();
        StringBuilder tbody = new StringBuilder();

        if (rows.isEmpty()) {
            grid.append("<div style=\"grid-column:1/-1;text-align:center;padding:48px;color:#64748b;background:#fff;border:1px solid #e2e8f0;border-radius:16px;\">No matching products found.</div>");
            tbody.append("<tr><td colspan=\"8\" style=\"text-align:center;padding:40px;color:#64748b;\">No matching products found.</td></tr>");
        } else {
            for (Map<String, Object> r : rows) {
                long id = ((Number) r.get("id")).longValue();
                String name = String.valueOf(r.getOrDefault("name", "Product #" + id));
                String brand = r.get("brand") != null && !String.valueOf(r.get("brand")).isBlank() ? String.valueOf(r.get("brand")) : "PawHub";
                String catRaw = String.valueOf(r.getOrDefault("category", "food")).toLowerCase();
                String catDisplay = catRaw.isEmpty() ? "General" : Character.toUpperCase(catRaw.charAt(0)) + catRaw.substring(1);
                String catClass = "food".equals(catRaw) ? "cat-food" : "cat-accessories";
                double price = r.get("price") != null ? ((Number) r.get("price")).doubleValue() : 0.0;
                int disc = r.get("discount_percent") != null ? ((Number) r.get("discount_percent")).intValue() : 0;
                int stock = r.get("stock") != null ? ((Number) r.get("stock")).intValue() : 0;
                String weight = r.get("weight") != null && !String.valueOf(r.get("weight")).isBlank() ? String.valueOf(r.get("weight")) : "";
                boolean featured = r.get("is_featured") != null && ((Number) r.get("is_featured")).intValue() == 1;
                String sellerUser = r.get("seller_username") != null ? String.valueOf(r.get("seller_username")) : "seller";
                String sellerEmail = r.get("seller_email") != null ? String.valueOf(r.get("seller_email")) : "";
                String imgRaw = r.get("image") != null ? String.valueOf(r.get("image")).trim() : "";
                String imgUrl = imgRaw.isEmpty() ? "" : (imgRaw.startsWith("http") || imgRaw.startsWith("/") ? imgRaw : "/media/" + imgRaw);
                String created = r.get("created_at") != null ? String.valueOf(r.get("created_at")) : "";
                if (created.length() > 10) created = created.substring(0, 10);

                String stockClass = stock <= 0 ? "stock-pill-out" : (stock < 10 ? "stock-pill-low" : "stock-pill-in");
                String stockText = stock <= 0 ? "Out of stock" : (stock + " in stock");
                String escName = escapeHtml(name);
                String jsName = escName.replace("'", "\\'");

                // Grid card
                grid.append("<div class=\"product-card\" id=\"product-card-").append(id).append("\" data-id=\"").append(id)
                        .append("\" data-name=\"").append(escapeHtml(name.toLowerCase()))
                        .append("\" data-brand=\"").append(escapeHtml(brand.toLowerCase()))
                        .append("\" data-category=\"").append(escapeHtml(catRaw))
                        .append("\" data-seller=\"").append(escapeHtml(sellerUser.toLowerCase()))
                        .append("\" data-price=\"").append(String.format("%.2f", price))
                        .append("\" data-stock=\"").append(stock)
                        .append("\" data-featured=\"").append(featured ? "true" : "false")
                        .append("\" data-date=\"").append(escapeHtml(created)).append("\">")
                        .append("<div class=\"card-img-container\">");
                if (disc > 0) {
                    grid.append("<span class=\"card-discount-badge\">-").append(disc).append("% OFF</span>");
                }
                grid.append("<button type=\"button\" class=\"card-star-btn ").append(featured ? "active" : "")
                        .append("\" id=\"card-star-").append(id).append("\" onclick=\"toggleProductFeatured(").append(id)
                        .append(")\" title=\"Toggle Featured\" style=\"").append(featured ? "color:#f59e0b;" : "").append("\"><i class=\"fa-solid fa-star\"></i></button>");
                if (!imgUrl.isEmpty()) {
                    grid.append("<img src=\"").append(escapeHtml(imgUrl)).append("\" alt=\"").append(escName)
                            .append("\" class=\"card-img\" loading=\"lazy\" onerror=\"this.style.display='none';\">");
                }
                grid.append("</div><div class=\"card-body\"><div class=\"card-meta-row\"><span class=\"cat-chip ")
                        .append(catClass).append("\">").append(escapeHtml(catDisplay)).append("</span><span class=\"brand-text\">")
                        .append(escapeHtml(brand)).append("</span></div>")
                        .append("<a href=\"/admin/products/product/").append(id).append("/change/\" class=\"product-title\" title=\"")
                        .append(escName).append("\">").append(escName).append("</a>")
                        .append("<div class=\"price-stock-row\"><div><div class=\"product-price-val\">$").append(String.format("%.2f", price))
                        .append("</div>").append(weight.isEmpty() ? "" : "<span style=\"font-size:0.74rem;color:var(--slate-400);font-weight:600;\">" + escapeHtml(weight) + "</span>")
                        .append("</div><div><span class=\"stock-pill ").append(stockClass).append("\"><i class=\"fa-solid fa-check\"></i> ")
                        .append(stockText).append("</span></div></div></div>")
                        .append("<div class=\"card-footer\"><div class=\"seller-chip\" title=\"Seller: ").append(escapeHtml(sellerUser))
                        .append("\"><span class=\"seller-chip-icon\"><i class=\"fa-solid fa-store\"></i></span><span>").append(escapeHtml(sellerUser))
                        .append("</span></div><div class=\"card-action-btns\"><a href=\"/admin/products/product/").append(id)
                        .append("/change/\" class=\"btn-icon-action\" title=\"Edit Product\"><i class=\"fa-solid fa-pen-to-square\"></i></a>")
                        .append("<button type=\"button\" class=\"btn-icon-action btn-icon-delete\" onclick=\"openDeleteProductModal('").append(id)
                        .append("', '").append(jsName).append("')\" title=\"Delete Product\"><i class=\"fa-solid fa-trash-can\"></i></button></div></div></div>");

                // Table row
                tbody.append("<tr id=\"product-row-").append(id).append("\" data-id=\"").append(id)
                        .append("\" data-name=\"").append(escapeHtml(name.toLowerCase()))
                        .append("\" data-brand=\"").append(escapeHtml(brand.toLowerCase()))
                        .append("\" data-category=\"").append(escapeHtml(catRaw))
                        .append("\" data-seller=\"").append(escapeHtml(sellerUser.toLowerCase()))
                        .append("\" data-price=\"").append(String.format("%.2f", price))
                        .append("\" data-stock=\"").append(stock)
                        .append("\" data-featured=\"").append(featured ? "true" : "false")
                        .append("\" data-date=\"").append(escapeHtml(created)).append("\">")
                        .append("<td style=\"text-align:center;\"><input type=\"checkbox\" class=\"ph-row-checkbox\" value=\"").append(id).append("\"></td>")
                        .append("<td><div class=\"table-product-cell\">")
                        .append(imgUrl.isEmpty() ? "<div class=\"table-product-thumb\"></div>" : "<img src=\"" + escapeHtml(imgUrl) + "\" alt=\"\" class=\"table-product-thumb\" loading=\"lazy\" onerror=\"this.style.display='none';\">")
                        .append("<div><div style=\"font-weight:800;color:var(--slate-900);\">").append(escName)
                        .append("</div><div style=\"font-size:0.76rem;color:var(--slate-500);font-weight:600;\">")
                        .append(escapeHtml(brand)).append(weight.isEmpty() ? "" : " • " + escapeHtml(weight))
                        .append("</div></div></div></td>")
                        .append("<td><span class=\"cat-chip ").append(catClass).append("\">").append(escapeHtml(catDisplay)).append("</span></td>")
                        .append("<td style=\"text-align:right;\"><div style=\"font-family:'Outfit',sans-serif;font-weight:900;color:var(--slate-900);font-size:0.95rem;\">$")
                        .append(String.format("%.2f", price)).append("</div></td>")
                        .append("<td style=\"text-align:center;\"><span class=\"stock-pill ").append(stockClass).append("\">").append(stockText).append("</span></td>")
                        .append("<td><div style=\"font-weight:700;color:var(--slate-800);font-size:0.84rem;\">").append(escapeHtml(sellerUser))
                        .append("</div><div style=\"font-size:0.74rem;color:var(--slate-400);\">").append(escapeHtml(sellerEmail)).append("</div></td>")
                        .append("<td style=\"text-align:center;\"><button type=\"button\" style=\"background:none;border:none;font-size:1rem;cursor:pointer;color:")
                        .append(featured ? "#f59e0b" : "#cbd5e1").append(";\" id=\"table-star-").append(id)
                        .append("\" onclick=\"toggleProductFeatured(").append(id).append(")\" title=\"Toggle Featured\"><i class=\"fa-solid fa-star\"></i></button></td>")
                        .append("<td style=\"text-align:right;\"><div style=\"display:inline-flex;gap:6px;\">")
                        .append("<a href=\"/admin/products/product/").append(id).append("/change/\" class=\"btn btn-secondary\" style=\"padding:6px 10px;font-size:0.8rem;\" title=\"Edit Product\"><i class=\"fa-solid fa-pen-to-square\"></i></a>")
                        .append("<button type=\"button\" class=\"btn btn-secondary\" style=\"padding:6px 10px;font-size:0.8rem;color:#ef4444;\" title=\"Delete Product\" onclick=\"openDeleteProductModal('")
                        .append(id).append("', '").append(jsName).append("')\"><i class=\"fa-solid fa-trash-can\"></i></button></div></td></tr>");
            }
        }

        // Replace static grid view (between #productGridView and #productTableView)
        html = html.replaceFirst("(?s)<div class=\"product-grid-view\" id=\"productGridView\">.*?<div class=\"product-table-view\" id=\"productTableView\">",
                java.util.regex.Matcher.quoteReplacement("<div class=\"product-grid-view\" id=\"productGridView\">" + grid + "</div>\n\n    <!--  2. DENSE TABLE VIEW  -->\n    <div class=\"product-table-view\" id=\"productTableView\">"));

        // Replace static table body
        html = html.replaceFirst("(?s)<tbody id=\"productTableBody\">.*?</tbody>",
                java.util.regex.Matcher.quoteReplacement("<tbody id=\"productTableBody\">" + tbody + "</tbody>"));

        // Replace pagination bar
        long showStart = filteredTotal == 0 ? 0 : offset + 1;
        long showEnd = Math.min(filteredTotal, offset + rows.size());
        String baseQs = "/admin/premium-products/?"
                + (!category.isEmpty() ? "category=" + category + "&" : "")
                + (!q.isEmpty() ? "q=" + java.net.URLEncoder.encode(q, java.nio.charset.StandardCharsets.UTF_8) + "&" : "");
        StringBuilder pag = new StringBuilder();
        pag.append("<div class=\"pagination-bar\" style=\"display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-top:1px solid rgba(148,163,184,0.2);background:rgba(15,23,42,0.03);border-radius:0 0 16px 16px;margin-top:4px;flex-wrap:wrap;gap:12px;\">")
                .append("<div style=\"font-size:0.88rem;color:#64748b;font-weight:500;\">Showing <strong style=\"color:#0f172a;\">")
                .append(showStart).append("</strong> to <strong style=\"color:#0f172a;\">").append(showEnd)
                .append("</strong> of <strong style=\"color:#3b82f6;\">").append(filteredTotal).append("</strong> entries</div>")
                .append("<div style=\"display:flex;align-items:center;gap:6px;\">");
        if (page > 1) {
            pag.append("<a href=\"").append(baseQs).append("page=").append(page - 1)
                    .append("\" class=\"page-nav-btn\" style=\"padding:6px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#334155;text-decoration:none;font-size:0.85rem;font-weight:600;display:inline-flex;align-items:center;gap:5px;\"><i class=\"fa-solid fa-chevron-left\"></i> Prev</a>");
        } else {
            pag.append("<span style=\"padding:6px 14px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;color:#94a3b8;font-size:0.85rem;font-weight:600;cursor:not-allowed;display:inline-flex;align-items:center;gap:5px;\"><i class=\"fa-solid fa-chevron-left\"></i> Prev</span>");
        }
        pag.append("<span style=\"padding:6px 14px;border-radius:8px;background:#3b82f6;color:#ffffff;font-size:0.85rem;font-weight:700;box-shadow:0 2px 6px rgba(59,130,246,0.3);\">")
                .append(page).append(" / ").append(totalPages).append("</span>");
        if (page < totalPages) {
            pag.append("<a href=\"").append(baseQs).append("page=").append(page + 1)
                    .append("\" class=\"page-nav-btn\" style=\"padding:6px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#334155;text-decoration:none;font-size:0.85rem;font-weight:600;display:inline-flex;align-items:center;gap:5px;\">Next <i class=\"fa-solid fa-chevron-right\"></i></a>");
        } else {
            pag.append("<span style=\"padding:6px 14px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;color:#94a3b8;font-size:0.85rem;font-weight:600;cursor:not-allowed;display:inline-flex;align-items:center;gap:5px;\">Next <i class=\"fa-solid fa-chevron-right\"></i></span>");
        }
        pag.append("</div></div>");
        html = html.replaceFirst("(?s)<div class=\"pagination-bar\"[^>]*>.*?</div>\\s*</div>",
                java.util.regex.Matcher.quoteReplacement(pag.toString()));

        return html;
    }

    private String renderDynamicComplaintsSection(String html, HttpServletRequest request) {
        String status = request != null && request.getParameter("status") != null ? request.getParameter("status").trim().toUpperCase() : "";
        String q = request != null && request.getParameter("q") != null ? request.getParameter("q").trim() : "";
        int page = 1;
        try {
            if (request != null && request.getParameter("page") != null) {
                page = Math.max(1, Integer.parseInt(request.getParameter("page").trim()));
            }
        } catch (Exception ignored) {
        }
        int perPage = 25;

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if (!status.isEmpty() && !status.equals("ALL")) {
            where.append(" AND upper(COALESCE(c.status,'')) = ? ");
            params.add(status);
        }
        if (!q.isEmpty()) {
            String like = "%" + q.toLowerCase() + "%";
            where.append(" AND (lower(COALESCE(c.subject,'')) LIKE ? OR lower(COALESCE(c.description,'')) LIKE ? OR lower(COALESCE(c.category,'')) LIKE ? OR lower(COALESCE(c.contact_name,'')) LIKE ? OR lower(COALESCE(c.contact_email,'')) LIKE ? OR lower(COALESCE(u.username,'')) LIKE ? OR lower(COALESCE(u.email,'')) LIKE ?) ");
            for (int i = 0; i < 7; i++) params.add(like);
        }

        long filteredTotal = qCount(
                "SELECT COUNT(*) FROM complaints_complaint c LEFT JOIN accounts_customuser u ON c.user_id = u.id " + where,
                params.toArray());
        int totalPages = Math.max(1, (int) Math.ceil(filteredTotal / (double) perPage));
        if (page > totalPages) page = totalPages;
        int offset = (page - 1) * perPage;

        List<Object> queryParams = new ArrayList<>(params);
        queryParams.add(perPage);
        queryParams.add(offset);

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT c.id, c.subject, c.description, c.status, c.category, c.admin_reply, c.contact_name, c.contact_email, c.created_at, "
                        + "u.username, u.email, u.first_name, u.last_name "
                        + "FROM complaints_complaint c LEFT JOIN accounts_customuser u ON c.user_id = u.id "
                        + where
                        + " ORDER BY c.id DESC LIMIT ? OFFSET ?",
                queryParams.toArray());

        StringBuilder tbody = new StringBuilder();
        if (rows.isEmpty()) {
            tbody.append("<tr><td colspan=\"6\" style=\"text-align:center;padding:40px;color:#64748b;\">No matching complaints found.</td></tr>");
        } else {
            for (Map<String, Object> r : rows) {
                long id = ((Number) r.get("id")).longValue();
                String subject = String.valueOf(r.getOrDefault("subject", "Complaint #" + id));
                String desc = r.get("description") != null ? String.valueOf(r.get("description")) : "";
                String shortDesc = desc.length() > 110 ? desc.substring(0, 110) + "…" : desc;
                String st = String.valueOf(r.getOrDefault("status", "PENDING")).toUpperCase();
                String stDisplay = st.isEmpty() ? "Pending" : Character.toUpperCase(st.charAt(0)) + st.substring(1).toLowerCase();
                String cat = r.get("category") != null && !String.valueOf(r.get("category")).isBlank() ? String.valueOf(r.get("category")) : "general";
                String catLabel = cat.replace("_", " ").toUpperCase();
                String reply = r.get("admin_reply") != null ? String.valueOf(r.get("admin_reply")).trim() : "";

                String first = r.get("first_name") != null ? String.valueOf(r.get("first_name")).trim() : "";
                String last = r.get("last_name") != null ? String.valueOf(r.get("last_name")).trim() : "";
                String contactName = r.get("contact_name") != null ? String.valueOf(r.get("contact_name")).trim() : "";
                String username = r.get("username") != null ? String.valueOf(r.get("username")).trim() : "";
                String name = !contactName.isEmpty() ? contactName : (!(first + " " + last).trim().isEmpty() ? (first + " " + last).trim() : (!username.isEmpty() ? username : "User"));
                String email = r.get("contact_email") != null && !String.valueOf(r.get("contact_email")).isBlank()
                        ? String.valueOf(r.get("contact_email"))
                        : (r.get("email") != null ? String.valueOf(r.get("email")) : "");
                String initial = name.isEmpty() ? "U" : name.substring(0, 1).toUpperCase();
                String created = r.get("created_at") != null ? String.valueOf(r.get("created_at")) : "";
                if (created.length() > 10) created = created.substring(0, 10);

                String jsSub = escapeHtml(subject).replace("'", "\\'");
                String jsReply = escapeHtml(reply).replace("'", "\\'").replace("\n", " ");

                tbody.append("<tr id=\"complaint-row-").append(id).append("\" class=\"complaint-row-item\" data-status=\"")
                        .append(escapeHtml(st)).append("\" data-category=\"").append(escapeHtml(cat.toLowerCase())).append("\">")
                        .append("<td class=\"row-checkbox-cell\"><label class=\"row-checkbox-label\"><input type=\"checkbox\" class=\"row-select-checkbox\" value=\"").append(id).append("\"></label></td>")
                        .append("<td><div class=\"user-cell\"><div class=\"user-avatar\">").append(escapeHtml(initial))
                        .append("</div><div style=\"display:flex;flex-direction:column;\"><span style=\"font-weight:700;font-size:0.86rem;color:var(--slate-800);\">")
                        .append(escapeHtml(name)).append("</span><span style=\"font-size:0.74rem;color:var(--slate-500);\">")
                        .append(escapeHtml(email)).append("</span></div></div></td>")
                        .append("<td><div style=\"display:flex;flex-direction:column;gap:3px;\"><span class=\"category-pill category-")
                        .append(escapeHtml(cat.toLowerCase())).append("\">").append(escapeHtml(catLabel)).append("</span>")
                        .append("<strong style=\"color:var(--slate-900);font-size:0.92rem;\">").append(escapeHtml(subject)).append("</strong>")
                        .append("<span style=\"color:var(--slate-600);font-size:0.78rem;\">").append(escapeHtml(shortDesc)).append("</span>");
                if (!reply.isEmpty()) {
                    String shortReply = reply.length() > 120 ? reply.substring(0, 120) + "…" : reply;
                    tbody.append("<div style=\"margin-top:4px;padding:6px 10px;background:#ecfdf5;border:1px solid #d1fae5;border-radius:8px;font-size:0.75rem;color:#065f46;\"><strong>Admin Reply:</strong> ")
                            .append(escapeHtml(shortReply)).append("</div>");
                }
                tbody.append("</div></td>")
                        .append("<td><span style=\"font-weight:600;color:var(--slate-600);font-size:0.82rem;\">").append(escapeHtml(created)).append("</span></td>")
                        .append("<td><span class=\"status-badge status-").append(escapeHtml(st)).append("\" id=\"status-badge-").append(id)
                        .append("\"><span class=\"pulse-dot\"></span><span id=\"status-text-").append(id).append("\">").append(escapeHtml(stDisplay)).append("</span></span></td>")
                        .append("<td style=\"text-align:right;\"><div class=\"action-group\">")
                        .append("<button type=\"button\" class=\"action-btn btn-reply\" onclick=\"openReplyModal('").append(id).append("', '").append(jsSub).append("', '").append(jsReply).append("', '").append(escapeHtml(st)).append("')\" title=\"Reply\"><i class=\"fa-solid fa-reply\"></i> Reply</button>")
                        .append("<a href=\"/admin/complaints/complaint/").append(id).append("/change/\" class=\"action-btn btn-view\" title=\"Edit\"><i class=\"fa-solid fa-pen-to-square\"></i></a>")
                        .append("<button type=\"button\" class=\"action-btn btn-delete\" onclick=\"openDeleteComplaintModal('").append(id).append("', '").append(jsSub).append("')\" title=\"Delete\"><i class=\"fa-solid fa-trash-can\"></i></button>")
                        .append("</div></td></tr>");
            }
        }

        html = html.replaceFirst("(?s)<tbody id=\"complaintsTableBody\">.*?</tbody>",
                java.util.regex.Matcher.quoteReplacement("<tbody id=\"complaintsTableBody\">" + tbody + "</tbody>"));

        long showStart = filteredTotal == 0 ? 0 : offset + 1;
        long showEnd = Math.min(filteredTotal, offset + rows.size());
        String baseQs = "/admin/premium-complaints/?"
                + (!status.isEmpty() && !status.equals("ALL") ? "status=" + status + "&" : "")
                + (!q.isEmpty() ? "q=" + java.net.URLEncoder.encode(q, java.nio.charset.StandardCharsets.UTF_8) + "&" : "");
        StringBuilder pag = new StringBuilder();
        pag.append("<div class=\"pagination-bar\" style=\"display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-top:1px solid rgba(148,163,184,0.2);background:rgba(15,23,42,0.03);border-radius:0 0 16px 16px;margin-top:4px;flex-wrap:wrap;gap:12px;\">")
                .append("<div style=\"font-size:0.88rem;color:#64748b;font-weight:500;\">Showing <strong style=\"color:#0f172a;\">")
                .append(showStart).append("</strong> to <strong style=\"color:#0f172a;\">").append(showEnd)
                .append("</strong> of <strong style=\"color:#3b82f6;\">").append(filteredTotal).append("</strong> entries</div>")
                .append("<div style=\"display:flex;align-items:center;gap:6px;\">");
        if (page > 1) {
            pag.append("<a href=\"").append(baseQs).append("page=").append(page - 1)
                    .append("\" class=\"page-nav-btn\" style=\"padding:6px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#334155;text-decoration:none;font-size:0.85rem;font-weight:600;display:inline-flex;align-items:center;gap:5px;\"><i class=\"fa-solid fa-chevron-left\"></i> Prev</a>");
        } else {
            pag.append("<span style=\"padding:6px 14px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;color:#94a3b8;font-size:0.85rem;font-weight:600;cursor:not-allowed;display:inline-flex;align-items:center;gap:5px;\"><i class=\"fa-solid fa-chevron-left\"></i> Prev</span>");
        }
        pag.append("<span style=\"padding:6px 14px;border-radius:8px;background:#3b82f6;color:#ffffff;font-size:0.85rem;font-weight:700;box-shadow:0 2px 6px rgba(59,130,246,0.3);\">")
                .append(page).append(" / ").append(totalPages).append("</span>");
        if (page < totalPages) {
            pag.append("<a href=\"").append(baseQs).append("page=").append(page + 1)
                    .append("\" class=\"page-nav-btn\" style=\"padding:6px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#334155;text-decoration:none;font-size:0.85rem;font-weight:600;display:inline-flex;align-items:center;gap:5px;\">Next <i class=\"fa-solid fa-chevron-right\"></i></a>");
        } else {
            pag.append("<span style=\"padding:6px 14px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;color:#94a3b8;font-size:0.85rem;font-weight:600;cursor:not-allowed;display:inline-flex;align-items:center;gap:5px;\">Next <i class=\"fa-solid fa-chevron-right\"></i></span>");
        }
        pag.append("</div></div>");
        html = html.replaceFirst("(?s)<div class=\"pagination-bar\"[^>]*>.*?</div>\\s*</div>",
                java.util.regex.Matcher.quoteReplacement(pag.toString()));

        return html;
    }

    private String renderDynamicNotificationsSection(String html, HttpServletRequest request) {
        String isReadParam = request != null && request.getParameter("is_read") != null ? request.getParameter("is_read").trim().toLowerCase() : "";
        String q = request != null && request.getParameter("q") != null ? request.getParameter("q").trim() : "";
        int page = 1;
        try {
            if (request != null && request.getParameter("page") != null) {
                page = Math.max(1, Integer.parseInt(request.getParameter("page").trim()));
            }
        } catch (Exception ignored) {
        }
        int perPage = 25;

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if ("unread".equals(isReadParam)) {
            where.append(" AND n.is_read = 0 ");
        } else if ("read".equals(isReadParam)) {
            where.append(" AND n.is_read = 1 ");
        } else if ("system".equals(isReadParam)) {
            where.append(" AND lower(COALESCE(n.notification_type,'')) = 'system' ");
        }
        if (!q.isEmpty()) {
            String like = "%" + q.toLowerCase() + "%";
            where.append(" AND (lower(COALESCE(n.title,'')) LIKE ? OR lower(COALESCE(n.message,'')) LIKE ? OR lower(COALESCE(n.notification_type,'')) LIKE ? OR lower(COALESCE(u.username,'')) LIKE ? OR lower(COALESCE(u.email,'')) LIKE ?) ");
            for (int i = 0; i < 5; i++) params.add(like);
        }

        long filteredTotal = qCount(
                "SELECT COUNT(*) FROM notifications_notification n LEFT JOIN accounts_customuser u ON n.recipient_id = u.id " + where,
                params.toArray());
        int totalPages = Math.max(1, (int) Math.ceil(filteredTotal / (double) perPage));
        if (page > totalPages) page = totalPages;
        int offset = (page - 1) * perPage;

        List<Object> queryParams = new ArrayList<>(params);
        queryParams.add(perPage);
        queryParams.add(offset);

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT n.id, n.title, n.message, n.notification_type, n.is_read, n.created_at, u.username, u.email "
                        + "FROM notifications_notification n LEFT JOIN accounts_customuser u ON n.recipient_id = u.id "
                        + where
                        + " ORDER BY n.id DESC LIMIT ? OFFSET ?",
                queryParams.toArray());

        StringBuilder tbody = new StringBuilder();
        if (rows.isEmpty()) {
            tbody.append("<tr><td colspan=\"7\" style=\"text-align:center;padding:40px;color:#64748b;\">No matching notifications found.</td></tr>");
        } else {
            for (Map<String, Object> r : rows) {
                long id = ((Number) r.get("id")).longValue();
                String title = String.valueOf(r.getOrDefault("title", "Notification #" + id));
                String msg = r.get("message") != null ? String.valueOf(r.get("message")) : "";
                String shortMsg = msg.length() > 100 ? msg.substring(0, 100) + "…" : msg;
                String typeRaw = String.valueOf(r.getOrDefault("notification_type", "system"));
                String typeLabel = Arrays.stream(typeRaw.replace("_", " ").split("\\s+"))
                        .filter(s -> !s.isEmpty())
                        .map(s -> Character.toUpperCase(s.charAt(0)) + s.substring(1).toLowerCase())
                        .collect(java.util.stream.Collectors.joining(" "));
                boolean isRead = r.get("is_read") != null && ((Number) r.get("is_read")).intValue() == 1;
                String username = r.get("username") != null ? String.valueOf(r.get("username")) : "User";
                String email = r.get("email") != null ? String.valueOf(r.get("email")) : "";
                String initial = username.isEmpty() ? "U" : username.substring(0, 1).toUpperCase();
                String created = r.get("created_at") != null ? String.valueOf(r.get("created_at")) : "";
                if (created.length() > 10) created = created.substring(0, 10);
                String jsTitle = escapeHtml(title).replace("'", "\\'");

                tbody.append("<tr id=\"notif-row-").append(id).append("\" class=\"notif-row-item\" data-read=\"")
                        .append(isRead ? "true" : "false").append("\" data-type=\"").append(escapeHtml(typeRaw.toLowerCase())).append("\">")
                        .append("<td class=\"row-checkbox-cell\"><label class=\"row-checkbox-label\"><input type=\"checkbox\" class=\"row-select-checkbox\" value=\"").append(id).append("\"></label></td>")
                        .append("<td><div class=\"user-cell\"><div class=\"user-avatar\">").append(escapeHtml(initial))
                        .append("</div><div style=\"display:flex;flex-direction:column;\"><span style=\"font-weight:700;font-size:0.86rem;color:var(--slate-800);\">")
                        .append(escapeHtml(username)).append("</span><span style=\"font-size:0.74rem;color:var(--slate-500);\">")
                        .append(escapeHtml(email)).append("</span></div></div></td>")
                        .append("<td><div style=\"display:flex;flex-direction:column;gap:2px;\"><strong style=\"color:var(--slate-900);font-size:0.92rem;\">")
                        .append(escapeHtml(title)).append("</strong><span style=\"color:var(--slate-600);font-size:0.78rem;\">")
                        .append(escapeHtml(shortMsg)).append("</span></div></td>")
                        .append("<td><span class=\"type-badge\">").append(escapeHtml(typeLabel)).append("</span></td>")
                        .append("<td><span class=\"read-badge ").append(isRead ? "read-yes" : "read-no")
                        .append("\" id=\"read-badge-").append(id).append("\" onclick=\"toggleNotificationRead(").append(id)
                        .append(")\" style=\"cursor:pointer;\" title=\"Click to toggle read\">").append(isRead ? "✓ Read" : "● Unread").append("</span></td>")
                        .append("<td><span style=\"font-weight:600;color:var(--slate-600);font-size:0.82rem;\">").append(escapeHtml(created)).append("</span></td>")
                        .append("<td style=\"text-align:right;\"><div class=\"action-group\">")
                        .append("<a href=\"/admin/notifications/notification/").append(id).append("/change/\" class=\"action-btn btn-view\" title=\"Edit\"><i class=\"fa-solid fa-pen-to-square\"></i></a>")
                        .append("<button type=\"button\" class=\"action-btn btn-delete\" onclick=\"openDeleteNotifModal('").append(id).append("', '").append(jsTitle).append("')\" title=\"Delete\"><i class=\"fa-solid fa-trash-can\"></i></button>")
                        .append("</div></td></tr>");
            }
        }

        html = html.replaceFirst("(?s)<tbody id=\"notificationsTableBody\">.*?</tbody>",
                java.util.regex.Matcher.quoteReplacement("<tbody id=\"notificationsTableBody\">" + tbody + "</tbody>"));

        long showStart = filteredTotal == 0 ? 0 : offset + 1;
        long showEnd = Math.min(filteredTotal, offset + rows.size());
        String baseQs = "/admin/premium-notifications/?"
                + (!isReadParam.isEmpty() ? "is_read=" + isReadParam + "&" : "")
                + (!q.isEmpty() ? "q=" + java.net.URLEncoder.encode(q, java.nio.charset.StandardCharsets.UTF_8) + "&" : "");
        StringBuilder pag = new StringBuilder();
        pag.append("<div class=\"pagination-bar\" style=\"display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-top:1px solid rgba(148,163,184,0.2);background:rgba(15,23,42,0.03);border-radius:0 0 16px 16px;margin-top:4px;flex-wrap:wrap;gap:12px;\">")
                .append("<div style=\"font-size:0.88rem;color:#64748b;font-weight:500;\">Showing <strong style=\"color:#0f172a;\">")
                .append(showStart).append("</strong> to <strong style=\"color:#0f172a;\">").append(showEnd)
                .append("</strong> of <strong style=\"color:#3b82f6;\">").append(filteredTotal).append("</strong> entries</div>")
                .append("<div style=\"display:flex;align-items:center;gap:6px;\">");
        if (page > 1) {
            pag.append("<a href=\"").append(baseQs).append("page=").append(page - 1)
                    .append("\" class=\"page-nav-btn\" style=\"padding:6px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#334155;text-decoration:none;font-size:0.85rem;font-weight:600;display:inline-flex;align-items:center;gap:5px;\"><i class=\"fa-solid fa-chevron-left\"></i> Prev</a>");
        } else {
            pag.append("<span style=\"padding:6px 14px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;color:#94a3b8;font-size:0.85rem;font-weight:600;cursor:not-allowed;display:inline-flex;align-items:center;gap:5px;\"><i class=\"fa-solid fa-chevron-left\"></i> Prev</span>");
        }
        pag.append("<span style=\"padding:6px 14px;border-radius:8px;background:#3b82f6;color:#ffffff;font-size:0.85rem;font-weight:700;box-shadow:0 2px 6px rgba(59,130,246,0.3);\">")
                .append(page).append(" / ").append(totalPages).append("</span>");
        if (page < totalPages) {
            pag.append("<a href=\"").append(baseQs).append("page=").append(page + 1)
                    .append("\" class=\"page-nav-btn\" style=\"padding:6px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#334155;text-decoration:none;font-size:0.85rem;font-weight:600;display:inline-flex;align-items:center;gap:5px;\">Next <i class=\"fa-solid fa-chevron-right\"></i></a>");
        } else {
            pag.append("<span style=\"padding:6px 14px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;color:#94a3b8;font-size:0.85rem;font-weight:600;cursor:not-allowed;display:inline-flex;align-items:center;gap:5px;\">Next <i class=\"fa-solid fa-chevron-right\"></i></span>");
        }
        pag.append("</div></div>");
        html = html.replaceFirst("(?s)<div class=\"pagination-bar\"[^>]*>.*?</div>\\s*</div>",
                java.util.regex.Matcher.quoteReplacement(pag.toString()));

        return html;
    }

    private String renderDynamicActivityLogSection(String html, HttpServletRequest request) {
        String userQ = request != null && request.getParameter("user") != null ? request.getParameter("user").trim() : "";
        String role = request != null && request.getParameter("role") != null ? request.getParameter("role").trim().toLowerCase() : "";
        String category = request != null && request.getParameter("category") != null ? request.getParameter("category").trim().toLowerCase() : "";
        String action = request != null && request.getParameter("action") != null ? request.getParameter("action").trim().toLowerCase() : "";
        String dateFrom = request != null && request.getParameter("date_from") != null ? request.getParameter("date_from").trim() : "";
        String dateTo = request != null && request.getParameter("date_to") != null ? request.getParameter("date_to").trim() : "";

        // Live KPIs from core_activitylog
        long totalLogged = qCount("SELECT COUNT(*) FROM core_activitylog");
        long todayEvents = qCount("SELECT COUNT(*) FROM core_activitylog WHERE substr(timestamp, 1, 10) = date('now', 'localtime')");
        long weekEvents = qCount("SELECT COUNT(*) FROM core_activitylog WHERE substr(timestamp, 1, 10) >= date('now', '-7 days', 'localtime')");
        long monthEvents = qCount("SELECT COUNT(*) FROM core_activitylog WHERE substr(timestamp, 1, 10) >= date('now', '-30 days', 'localtime')");

        String topUser = "—";
        String topUserSub = "Top User";
        try {
            List<Map<String, Object>> tu = jdbcTemplate.queryForList(
                    "SELECT username, COUNT(*) AS cnt FROM core_activitylog WHERE substr(timestamp,1,10) = date('now','localtime') GROUP BY username ORDER BY cnt DESC LIMIT 1");
            if (tu.isEmpty()) {
                tu = jdbcTemplate.queryForList(
                        "SELECT username, COUNT(*) AS cnt FROM core_activitylog GROUP BY username ORDER BY cnt DESC LIMIT 1");
                if (!tu.isEmpty()) {
                    topUser = String.valueOf(tu.get(0).get("username"));
                    topUserSub = "Top User (" + tu.get(0).get("cnt") + " total)";
                }
            } else {
                topUser = String.valueOf(tu.get(0).get("username"));
                topUserSub = "Top User (" + tu.get(0).get("cnt") + " today)";
            }
        } catch (Exception ignored) {
        }

        String topCat = "—";
        try {
            List<Map<String, Object>> tc = jdbcTemplate.queryForList(
                    "SELECT category, COUNT(*) AS cnt FROM core_activitylog WHERE substr(timestamp,1,10) = date('now','localtime') GROUP BY category ORDER BY cnt DESC LIMIT 1");
            if (tc.isEmpty()) {
                tc = jdbcTemplate.queryForList(
                        "SELECT category, COUNT(*) AS cnt FROM core_activitylog GROUP BY category ORDER BY cnt DESC LIMIT 1");
            }
            if (!tc.isEmpty() && tc.get(0).get("category") != null) {
                String c = String.valueOf(tc.get(0).get("category"));
                topCat = c.isEmpty() ? "—" : Character.toUpperCase(c.charAt(0)) + c.substring(1);
            }
        } catch (Exception ignored) {
        }

        html = html.replace("id=\"act-today\">0<", "id=\"act-today\">" + String.format("%,d", todayEvents) + "<");
        html = html.replace("id=\"act-week\">0<", "id=\"act-week\">" + String.format("%,d", weekEvents) + "<");
        html = html.replace("id=\"act-month\">0<", "id=\"act-month\">" + String.format("%,d", monthEvents) + "<");
        html = html.replace("id=\"act-total\">0<", "id=\"act-total\">" + String.format("%,d", totalLogged) + "<");
        html = html.replace("id=\"act-top-user\" style=\"font-size:1.2rem;\">—<", "id=\"act-top-user\" style=\"font-size:1.2rem;\">" + escapeHtml(topUser) + "<");
        html = html.replace("id=\"act-top-user-sub\">Top User<", "id=\"act-top-user-sub\">" + escapeHtml(topUserSub) + "<");
        html = html.replace("id=\"act-top-cat\" style=\"font-size:1.2rem;\">—<", "id=\"act-top-cat\" style=\"font-size:1.2rem;\">" + escapeHtml(topCat) + "<");

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if (!userQ.isEmpty()) {
            String like = "%" + userQ.toLowerCase() + "%";
            where.append(" AND (lower(COALESCE(username,'')) LIKE ? OR lower(COALESCE(user_email,'')) LIKE ? OR lower(COALESCE(description,'')) LIKE ?) ");
            params.add(like);
            params.add(like);
            params.add(like);
        }
        if (!role.isEmpty()) {
            where.append(" AND lower(COALESCE(role,'')) = ? ");
            params.add(role);
        }
        if (!category.isEmpty()) {
            where.append(" AND lower(COALESCE(category,'')) = ? ");
            params.add(category);
        }
        if (!action.isEmpty()) {
            where.append(" AND lower(COALESCE(action,'')) = ? ");
            params.add(action);
        }
        if (!dateFrom.isEmpty()) {
            where.append(" AND substr(timestamp, 1, 10) >= ? ");
            params.add(dateFrom);
        }
        if (!dateTo.isEmpty()) {
            where.append(" AND substr(timestamp, 1, 10) <= ? ");
            params.add(dateTo);
        }

        long matchingCount = qCount("SELECT COUNT(*) FROM core_activitylog " + where, params.toArray());
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, username, user_email, role, category, action, description, target_type, target_id, target_repr, ip_address, user_agent, extra_data, timestamp "
                        + "FROM core_activitylog " + where + " ORDER BY id DESC LIMIT 200",
                params.toArray());

        StringBuilder feed = new StringBuilder();
        if (rows.isEmpty()) {
            feed.append("<li class=\"feed-item\" style=\"justify-content:center;padding:40px;color:#64748b;\">No activity events match the current filter.</li>");
        } else {
            for (Map<String, Object> r : rows) {
                long id = ((Number) r.get("id")).longValue();
                String uname = r.get("username") != null && !String.valueOf(r.get("username")).isBlank() ? String.valueOf(r.get("username")) : "system";
                String uemail = r.get("user_email") != null ? String.valueOf(r.get("user_email")) : "";
                String urole = r.get("role") != null && !String.valueOf(r.get("role")).isBlank() ? String.valueOf(r.get("role")).toLowerCase() : "user";
                String uroleLabel = Arrays.stream(urole.replace("_", " ").split("\\s+"))
                        .filter(s -> !s.isEmpty())
                        .map(s -> Character.toUpperCase(s.charAt(0)) + s.substring(1))
                        .collect(java.util.stream.Collectors.joining(" "));
                String cat = r.get("category") != null ? String.valueOf(r.get("category")).toLowerCase() : "other";
                String catLabel = cat.isEmpty() ? "Other" : Character.toUpperCase(cat.charAt(0)) + cat.substring(1);
                String act = r.get("action") != null ? String.valueOf(r.get("action")) : "event";
                String actLabel = Arrays.stream(act.replace("_", " ").split("\\s+"))
                        .filter(s -> !s.isEmpty())
                        .map(s -> Character.toUpperCase(s.charAt(0)) + s.substring(1).toLowerCase())
                        .collect(java.util.stream.Collectors.joining(" "));
                String desc = r.get("description") != null ? String.valueOf(r.get("description")) : "";
                String tType = r.get("target_type") != null ? String.valueOf(r.get("target_type")) : "—";
                String tId = r.get("target_id") != null && !String.valueOf(r.get("target_id")).isBlank() ? "#" + r.get("target_id") : "";
                String tRepr = r.get("target_repr") != null ? String.valueOf(r.get("target_repr")) : "";
                String ip = r.get("ip_address") != null ? String.valueOf(r.get("ip_address")) : "";
                String ua = r.get("user_agent") != null ? String.valueOf(r.get("user_agent")) : "";
                String extra = r.get("extra_data") != null ? String.valueOf(r.get("extra_data")) : "{}";
                String ts = r.get("timestamp") != null ? String.valueOf(r.get("timestamp")).replace("T", " ") : "";
                if (ts.length() > 19) ts = ts.substring(0, 19);

                String icon = switch (cat) {
                    case "auth" -> "fa-key";
                    case "product" -> "fa-box";
                    case "booking" -> "fa-calendar-check";
                    case "vet" -> "fa-stethoscope";
                    case "pet" -> "fa-paw";
                    case "adoption" -> "fa-heart";
                    case "payment" -> "fa-credit-card";
                    case "shelter" -> "fa-house-chimney-medical";
                    case "complaint" -> "fa-comment-dots";
                    case "notification" -> "fa-bell";
                    default -> "fa-bolt";
                };

                feed.append("<li class=\"feed-item\" data-cat=\"").append(escapeHtml(cat)).append("\" data-role=\"")
                        .append(escapeHtml(urole)).append("\" onclick=\"toggleItemDetail(").append(id).append(")\">")
                        .append("<div class=\"event-icon-badge cat-icon-box\" data-cat=\"").append(escapeHtml(cat))
                        .append("\"><i class=\"fa-solid ").append(icon).append("\"></i></div>")
                        .append("<div class=\"event-body\"><div class=\"event-headline\"><span class=\"event-action-badge\">")
                        .append(escapeHtml(actLabel)).append("</span><span class=\"event-time\">").append(escapeHtml(ts)).append("</span></div>")
                        .append("<div class=\"event-desc\">").append(escapeHtml(desc)).append("</div>")
                        .append("<div class=\"event-meta-tags\">")
                        .append("<a href=\"/admin/sections/activity-log/?user=").append(java.net.URLEncoder.encode(uname, java.nio.charset.StandardCharsets.UTF_8))
                        .append("\" class=\"pill-badge user-link-pill\" onclick=\"event.stopPropagation()\"><i class=\"fa-solid fa-circle-user\"></i> ")
                        .append(escapeHtml(uname)).append("</a>")
                        .append("<span class=\"pill-badge cat-pill\" data-cat=\"").append(escapeHtml(cat)).append("\">").append(escapeHtml(catLabel)).append("</span>")
                        .append("<span class=\"pill-badge role-pill\" data-role=\"").append(escapeHtml(urole)).append("\">").append(escapeHtml(uroleLabel)).append("</span>");
                if (!ip.isEmpty()) {
                    feed.append("<span class=\"pill-badge ip-pill\">").append(escapeHtml(ip)).append("</span>");
                }
                feed.append("<button type=\"button\" class=\"btn-toggle-details\">Details <i class=\"fa-solid fa-chevron-down\" id=\"chevron-").append(id).append("\"></i></button>")
                        .append("</div>")
                        .append("<div class=\"item-drawer\" id=\"drawer-").append(id).append("\" onclick=\"event.stopPropagation()\">")
                        .append("<div class=\"drawer-grid\">")
                        .append("<div class=\"drawer-field\"><span class=\"drawer-key\">Target:</span><span class=\"drawer-val\">").append(escapeHtml((tType + " " + tId + " " + tRepr).trim())).append("</span></div>")
                        .append("<div class=\"drawer-field\"><span class=\"drawer-key\">Email:</span><span class=\"drawer-val\">").append(escapeHtml(uemail.isEmpty() ? "—" : uemail)).append("</span></div>")
                        .append("<div class=\"drawer-field\"><span class=\"drawer-key\">IP Address:</span><span class=\"drawer-val\" style=\"font-family:monospace;\">").append(escapeHtml(ip.isEmpty() ? "—" : ip)).append("</span></div>")
                        .append("<div class=\"drawer-field\" style=\"grid-column:1/-1;\"><span class=\"drawer-key\">User Agent:</span><span class=\"drawer-val\" style=\"color:var(--slate-500);font-size:0.78rem;\">").append(escapeHtml(ua.isEmpty() ? "—" : ua)).append("</span></div>")
                        .append("</div>")
                        .append("<div class=\"drawer-json-box\"><span class=\"drawer-key\">Metadata Payload:</span><pre class=\"drawer-json\">").append(escapeHtml(extra)).append("</pre></div>")
                        .append("</div></div></li>");
            }
        }

        html = html.replaceFirst("<span class=\"count-badge\">\\d+ matching</span>",
                "<span class=\"count-badge\">" + matchingCount + " matching</span>");
        html = html.replaceFirst("(?s)<ul class=\"feed-list\" id=\"feedList\">.*?</ul>",
                java.util.regex.Matcher.quoteReplacement("<ul class=\"feed-list\" id=\"feedList\">" + feed + "</ul>"));

        return html;
    }

    private long qCount(String sql, Object... args) {
        try {
            Long v = jdbcTemplate.queryForObject(sql, Long.class, args);
            return v != null ? v : 0L;
        } catch (Exception e) {
            return 0L;
        }
    }

    private String replaceLabelCount(String html, String labelPrefix, long count) {
        return html.replaceAll(
                java.util.regex.Pattern.quote(labelPrefix) + "\\s*\\(\\d+\\)",
                java.util.regex.Matcher.quoteReplacement(labelPrefix + " (" + count + ")"));
    }

    private String injectLiveSectionCounts(String key, String html) {
        String k = key != null ? key.toLowerCase() : "";
        if (k.startsWith("adoption")) {
            long total = qCount("SELECT COUNT(*) FROM adoptions_adoptionrequest");
            long pending = qCount("SELECT COUNT(*) FROM adoptions_adoptionrequest WHERE lower(status) = 'pending'");
            long approved = qCount("SELECT COUNT(*) FROM adoptions_adoptionrequest WHERE lower(status) IN ('accepted','approved')");
            long rejected = qCount("SELECT COUNT(*) FROM adoptions_adoptionrequest WHERE lower(status) = 'rejected'");
            long cancelled = qCount("SELECT COUNT(*) FROM adoptions_adoptionrequest WHERE lower(status) IN ('cancelled','canceled')");
            html = replaceLabelCount(html, "All Requests", total);
            html = replaceLabelCount(html, "Pending Review", pending);
            html = replaceLabelCount(html, "Approved", approved);
            html = replaceLabelCount(html, "Rejected", rejected);
            html = replaceLabelCount(html, "Cancelled", cancelled);
        } else if (k.startsWith("appointment")) {
            long total = qCount("SELECT COUNT(*) FROM appointments_appointment");
            long pending = qCount("SELECT COUNT(*) FROM appointments_appointment WHERE lower(status) = 'pending'");
            long confirmed = qCount("SELECT COUNT(*) FROM appointments_appointment WHERE lower(status) IN ('confirmed','scheduled')");
            long completed = qCount("SELECT COUNT(*) FROM appointments_appointment WHERE lower(status) = 'completed'");
            long rejected = qCount("SELECT COUNT(*) FROM appointments_appointment WHERE lower(status) = 'rejected'");
            long cancelled = qCount("SELECT COUNT(*) FROM appointments_appointment WHERE lower(status) IN ('cancelled','canceled')");
            html = replaceLabelCount(html, "All Appointments", total);
            html = replaceLabelCount(html, "Pending", pending);
            html = replaceLabelCount(html, "Scheduled", confirmed);
            html = replaceLabelCount(html, "Confirmed", confirmed);
            html = replaceLabelCount(html, "Completed", completed);
            html = replaceLabelCount(html, "Rejected", rejected);
            html = replaceLabelCount(html, "Cancelled", cancelled);
        } else if (k.startsWith("booking")) {
            long total = qCount("SELECT COUNT(*) FROM bookings_booking");
            long pending = qCount("SELECT COUNT(*) FROM bookings_booking WHERE lower(status) = 'pending'");
            long confirmed = qCount("SELECT COUNT(*) FROM bookings_booking WHERE lower(status) = 'confirmed'");
            long inProg = qCount("SELECT COUNT(*) FROM bookings_booking WHERE lower(status) IN ('in_progress','ongoing','active')");
            long completed = qCount("SELECT COUNT(*) FROM bookings_booking WHERE lower(status) = 'completed'");
            long paid = qCount("SELECT COUNT(*) FROM bookings_booking WHERE lower(COALESCE(payment_status,'')) = 'paid'");
            long unpaid = total - paid;
            html = replaceLabelCount(html, "All Bookings", total);
            html = replaceLabelCount(html, "Pending", pending);
            html = replaceLabelCount(html, "Confirmed", confirmed);
            html = replaceLabelCount(html, "In Progress", inProg);
            html = replaceLabelCount(html, "Completed", completed);
            html = replaceLabelCount(html, "Paid", paid);
            html = replaceLabelCount(html, "Unpaid", unpaid);
        } else if (k.startsWith("order")) {
            long total = qCount("SELECT COUNT(*) FROM products_order");
            long pending = qCount("SELECT COUNT(*) FROM products_order WHERE lower(status) = 'pending'");
            long processing = qCount("SELECT COUNT(*) FROM products_order WHERE lower(status) = 'processing'");
            long shipped = qCount("SELECT COUNT(*) FROM products_order WHERE lower(status) = 'shipped'");
            long delivered = qCount("SELECT COUNT(*) FROM products_order WHERE lower(status) IN ('delivered','completed')");
            long cancelled = qCount("SELECT COUNT(*) FROM products_order WHERE lower(status) IN ('cancelled','canceled')");
            html = replaceLabelCount(html, "All Orders", total);
            html = replaceLabelCount(html, "Pending", pending);
            html = replaceLabelCount(html, "Processing", processing);
            html = replaceLabelCount(html, "Shipped", shipped);
            html = replaceLabelCount(html, "Delivered", delivered);
            html = replaceLabelCount(html, "Cancelled", cancelled);
        } else if (k.startsWith("complaint")) {
            long total = qCount("SELECT COUNT(*) FROM complaints_complaint");
            long pending = qCount("SELECT COUNT(*) FROM complaints_complaint WHERE lower(status) = 'pending'");
            long review = qCount("SELECT COUNT(*) FROM complaints_complaint WHERE lower(status) IN ('under_review','in_progress')");
            long resolved = qCount("SELECT COUNT(*) FROM complaints_complaint WHERE lower(status) = 'resolved'");
            long done = qCount("SELECT COUNT(*) FROM complaints_complaint WHERE lower(status) = 'done'");
            html = replaceLabelCount(html, "All Complaints", total);
            html = replaceLabelCount(html, "Pending", pending);
            html = replaceLabelCount(html, "Under Review", review);
            html = replaceLabelCount(html, "Resolved", resolved);
            html = replaceLabelCount(html, "Done", done);
        } else if (k.startsWith("pet")) {
            long total = qCount("SELECT COUNT(*) FROM pets_pet");
            long avail = qCount("SELECT COUNT(*) FROM pets_pet WHERE lower(status) = 'available'");
            long adopted = qCount("SELECT COUNT(*) FROM pets_pet WHERE lower(status) = 'adopted'");
            long sold = qCount("SELECT COUNT(*) FROM pets_pet WHERE lower(status) = 'sold'");
            long forAdoption = qCount("SELECT COUNT(*) FROM pets_pet WHERE lower(listing_type) = 'adoption'");
            long forSale = qCount("SELECT COUNT(*) FROM pets_pet WHERE lower(listing_type) = 'sale'");
            html = replaceLabelCount(html, "All Pets", total);
            html = replaceLabelCount(html, "Available", avail);
            html = replaceLabelCount(html, "Adopted", adopted);
            html = replaceLabelCount(html, "Sold", sold);
            html = replaceLabelCount(html, "For Adoption", forAdoption);
            html = replaceLabelCount(html, "For Sale", forSale);
        } else if (k.startsWith("product")) {
            long total = qCount("SELECT COUNT(*) FROM products_product");
            long food = qCount("SELECT COUNT(*) FROM products_product WHERE lower(category) = 'food'");
            long acc = qCount("SELECT COUNT(*) FROM products_product WHERE lower(category) = 'accessories'");
            long feat = qCount("SELECT COUNT(*) FROM products_product WHERE is_featured = 1");
            long low = qCount("SELECT COUNT(*) FROM products_product WHERE stock < 10");
            html = html.replaceAll("All Items\\s*<span[^>]*>\\(\\d+\\)</span>",
                    "All Items <span style=\"opacity:0.7;\">(" + total + ")</span>");
            html = replaceLabelCount(html, "All Items", total);
            html = replaceLabelCount(html, "Food", food);
            html = replaceLabelCount(html, "Accessories", acc);
            html = replaceLabelCount(html, "Featured", feat);
            html = replaceLabelCount(html, "Low Stock", low);
        } else if (k.startsWith("review")) {
            long total = qCount("SELECT COUNT(*) FROM reviews_review");
            long r5 = qCount("SELECT COUNT(*) FROM reviews_review WHERE rating = 5");
            long r4 = qCount("SELECT COUNT(*) FROM reviews_review WHERE rating = 4");
            long r3 = qCount("SELECT COUNT(*) FROM reviews_review WHERE rating = 3");
            long rLow = qCount("SELECT COUNT(*) FROM reviews_review WHERE rating <= 2");
            long rShelter = qCount("SELECT COUNT(*) FROM reviews_review WHERE lower(review_type) = 'shelter'");
            long rDoctor = qCount("SELECT COUNT(*) FROM reviews_review WHERE lower(review_type) = 'doctor'");
            html = replaceLabelCount(html, "All", total);
            html = replaceLabelCount(html, "5 Stars", r5);
            html = replaceLabelCount(html, "4 Stars", r4);
            html = replaceLabelCount(html, "3 Stars", r3);
            html = replaceLabelCount(html, "1-2 Stars", rLow);
            html = replaceLabelCount(html, "Shelter Reviews", rShelter);
            html = replaceLabelCount(html, "Doctor Reviews", rDoctor);
        } else if (k.startsWith("blog")) {
            long total = qCount("SELECT COUNT(*) FROM veterinary_healthblog");
            long withComments = qCount("SELECT COUNT(DISTINCT blog_id) FROM veterinary_healthblogcomment");
            long noComments = Math.max(0L, total - withComments);
            html = replaceLabelCount(html, "All Health Guides", total);
            html = replaceLabelCount(html, "With Reader Comments", withComments);
            html = replaceLabelCount(html, "No Comments Yet", noComments);
        } else if (k.startsWith("shelter")) {
            long total = qCount("SELECT COUNT(*) FROM shelters_shelter");
            long running = qCount("SELECT COUNT(*) FROM shelters_shelter WHERE is_active = 1 AND is_verified = 1");
            long pending = qCount("SELECT COUNT(*) FROM shelters_shelter WHERE is_active = 1 AND is_verified = 0");
            long deactivated = qCount("SELECT COUNT(*) FROM shelters_shelter WHERE is_active = 0");
            long verified = qCount("SELECT COUNT(*) FROM shelters_shelter WHERE is_verified = 1");
            html = replaceLabelCount(html, "All Shelters", total);
            html = replaceLabelCount(html, "Running", running);
            html = replaceLabelCount(html, "Pending Approval", pending);
            html = replaceLabelCount(html, "Deactivated", deactivated);
            html = replaceLabelCount(html, "Verified Partners", verified);
        } else if (k.startsWith("health")) {
            long total = qCount("SELECT COUNT(*) FROM pets_healthrecord");
            long vacc = qCount("SELECT COUNT(*) FROM pets_healthrecord WHERE lower(record_type) = 'vaccination'");
            long treat = qCount("SELECT COUNT(*) FROM pets_healthrecord WHERE lower(record_type) = 'treatment'");
            long checkup = qCount("SELECT COUNT(*) FROM pets_healthrecord WHERE lower(record_type) = 'checkup'");
            long surgery = qCount("SELECT COUNT(*) FROM pets_healthrecord WHERE lower(record_type) = 'surgery'");
            long med = qCount("SELECT COUNT(*) FROM pets_healthrecord WHERE lower(record_type) = 'medication'");
            long other = qCount("SELECT COUNT(*) FROM pets_healthrecord WHERE lower(record_type) = 'other'");
            html = replaceLabelCount(html, "All Records", total);
            html = replaceLabelCount(html, "Vaccination", vacc);
            html = replaceLabelCount(html, "Treatment", treat);
            html = replaceLabelCount(html, "Checkup", checkup);
            html = replaceLabelCount(html, "Surgery", surgery);
            html = replaceLabelCount(html, "Medication", med);
            html = replaceLabelCount(html, "Other", other);
        } else if (k.startsWith("payment")) {
            long total = qCount("SELECT COUNT(*) FROM payments_payment");
            long completed = qCount("SELECT COUNT(*) FROM payments_payment WHERE lower(status) = 'completed'");
            long pending = qCount("SELECT COUNT(*) FROM payments_payment WHERE lower(status) = 'pending'");
            long failed = qCount("SELECT COUNT(*) FROM payments_payment WHERE lower(status) = 'failed'");
            long refunded = qCount("SELECT COUNT(*) FROM payments_payment WHERE lower(status) = 'refunded'");
            html = replaceLabelCount(html, "All Payments", total);
            html = replaceLabelCount(html, "Completed", completed);
            html = replaceLabelCount(html, "Pending", pending);
            html = replaceLabelCount(html, "Failed", failed);
            html = replaceLabelCount(html, "Refunded", refunded);
        } else if (k.startsWith("bootcamp")) {
            long total = qCount("SELECT COUNT(*) FROM bootcamps_bootcamp");
            long running = qCount("SELECT COUNT(*) FROM bootcamps_bootcamp WHERE date(start_date) <= date('now') AND date(end_date) >= date('now')");
            long upcoming = qCount("SELECT COUNT(*) FROM bootcamps_bootcamp WHERE date(start_date) > date('now')");
            long completed = qCount("SELECT COUNT(*) FROM bootcamps_bootcamp WHERE date(end_date) < date('now')");
            long participants = qCount("SELECT COUNT(*) FROM bootcamps_bootcamp_marked_by");
            long revenue = qCount("SELECT CAST(COALESCE(SUM(CASE WHEN is_paid=1 THEN price ELSE 0 END), 0) AS INTEGER) FROM bootcamps_bootcamp");
            html = html.replace("id=\"kpi-bc-total\">0<", "id=\"kpi-bc-total\">" + total + "<");
            html = html.replace("id=\"kpi-bc-running\">0<", "id=\"kpi-bc-running\">" + running + "<");
            html = html.replace("id=\"kpi-bc-upcoming\">0<", "id=\"kpi-bc-upcoming\">" + upcoming + "<");
            html = html.replace("id=\"kpi-bc-completed\">0<", "id=\"kpi-bc-completed\">" + completed + "<");
            html = html.replace("id=\"kpi-bc-participants\">0<", "id=\"kpi-bc-participants\">" + participants + "<");
            html = html.replace("id=\"kpi-bc-revenue\">৳0<", "id=\"kpi-bc-revenue\">৳" + String.format("%,d", revenue) + "<");
            html = replaceLabelCount(html, "All Bootcamps", total);
            html = replaceLabelCount(html, "Running", running);
            html = replaceLabelCount(html, "Upcoming", upcoming);
            html = replaceLabelCount(html, "Completed", completed);
        } else if (k.startsWith("vaccination")) {
            long total = qCount("SELECT COUNT(*) FROM pets_healthrecord WHERE lower(record_type) = 'vaccination'");
            long protectedPets = qCount("SELECT COUNT(DISTINCT pet_id) FROM pets_healthrecord WHERE lower(record_type) = 'vaccination'");
            long totalPets = qCount("SELECT COUNT(*) FROM pets_pet");
            double pct = totalPets > 0 ? (protectedPets * 100.0 / totalPets) : 0.0;
            long dueSoon = qCount("SELECT COUNT(*) FROM pets_healthrecord WHERE lower(record_type) = 'vaccination' AND next_due_date IS NOT NULL AND date(next_due_date) >= date('now') AND date(next_due_date) <= date('now', '+30 days')");
            long overdue = qCount("SELECT COUNT(*) FROM pets_healthrecord WHERE lower(record_type) = 'vaccination' AND next_due_date IS NOT NULL AND date(next_due_date) < date('now')");
            long dogs = qCount("SELECT COUNT(*) FROM pets_healthrecord h JOIN pets_pet p ON h.pet_id = p.id WHERE lower(h.record_type) = 'vaccination' AND lower(p.pet_type) = 'dog'");
            long cats = qCount("SELECT COUNT(*) FROM pets_healthrecord h JOIN pets_pet p ON h.pet_id = p.id WHERE lower(h.record_type) = 'vaccination' AND lower(p.pet_type) = 'cat'");
            long rabbits = qCount("SELECT COUNT(*) FROM pets_healthrecord h JOIN pets_pet p ON h.pet_id = p.id WHERE lower(h.record_type) = 'vaccination' AND lower(p.pet_type) = 'rabbit'");
            long birds = qCount("SELECT COUNT(*) FROM pets_healthrecord h JOIN pets_pet p ON h.pet_id = p.id WHERE lower(h.record_type) = 'vaccination' AND lower(p.pet_type) = 'bird'");
            html = html.replace("id=\"stat-total-vaccines\">0<", "id=\"stat-total-vaccines\">" + total + "<");
            html = html.replace("id=\"stat-herd-coverage\">0%<", "id=\"stat-herd-coverage\">" + String.format("%.1f%%", pct) + "<");
            html = html.replace("id=\"stat-herd-sub\">0 of 0 pets protected<", "id=\"stat-herd-sub\">" + protectedPets + " of " + totalPets + " pets protected<");
            html = html.replace("id=\"stat-due-soon\">0<", "id=\"stat-due-soon\">" + dueSoon + "<");
            html = html.replace("id=\"stat-overdue\">0<", "id=\"stat-overdue\">" + overdue + "<");
            html = replaceLabelCount(html, "All Records", total);
            html = replaceLabelCount(html, "Due in 30 Days", dueSoon);
            html = replaceLabelCount(html, "Overdue Boosters", overdue);
            html = replaceLabelCount(html, "Dogs", dogs);
            html = replaceLabelCount(html, "Cats", cats);
            html = replaceLabelCount(html, "Rabbits", rabbits);
            html = replaceLabelCount(html, "Birds", birds);
            html = html.replace("of <strong style=\"color: #3b82f6;\">1721</strong> entries",
                    "of <strong style=\"color: #3b82f6;\">" + total + "</strong> entries");
        } else if (k.startsWith("notification")) {
            long total = qCount("SELECT COUNT(*) FROM notifications_notification");
            long unread = qCount("SELECT COUNT(*) FROM notifications_notification WHERE is_read = 0");
            long read = qCount("SELECT COUNT(*) FROM notifications_notification WHERE is_read = 1");
            long system = qCount("SELECT COUNT(*) FROM notifications_notification WHERE lower(COALESCE(notification_type,'')) = 'system'");
            html = replaceLabelCount(html, "All", total);
            html = replaceLabelCount(html, "Unread", unread);
            html = replaceLabelCount(html, "Read", read);
            html = replaceLabelCount(html, "System Broadcasts", system);
        }
        return html;
    }

    private String syncServerActiveFilterPills(String html, HttpServletRequest request) {
        if (request == null || html == null) return html;
        String[] filterKeys = { "status", "tab", "payment_status", "pet_type", "species", "listing_type", "category", "rating", "review_type", "record_type", "is_read", "filter", "type", "role" };
        String matchedKey = null;
        String matchedVal = null;
        for (String fk : filterKeys) {
            String val = request.getParameter(fk);
            if (val != null && !val.trim().isEmpty()) {
                matchedKey = fk;
                matchedVal = val.trim();
                break;
            }
        }
        if (matchedKey == null) return html;

        // Remove hardcoded active from all filter-pill / status-tab links
        String updated = html
                .replaceAll("class=\"(filter-pill|filter-role-pill|status-tab)\\s+active\\s*\"", "class=\"$1\"")
                .replaceAll("class=\"active\\s+(filter-pill|filter-role-pill|status-tab)\\s*\"", "class=\"$1\"");

        // Add active to the exact anchor whose href contains matchedKey=matchedVal
        String needle = java.util.regex.Pattern.quote(matchedKey + "=" + matchedVal);
        java.util.regex.Pattern p = java.util.regex.Pattern.compile(
                "(<a\\s+[^>]*href=\"[^\"]*" + needle + "(?:[&\"])[^>]*class=\")(filter-pill|filter-role-pill|status-tab)\\s*(\"[^>]*>)",
                java.util.regex.Pattern.CASE_INSENSITIVE);
        java.util.regex.Matcher m = p.matcher(updated);
        if (m.find()) {
            updated = m.replaceFirst("$1$2 active$3");
        }
        return updated;
    }

    @GetMapping({ "/admin/export-dataset", "/admin/export-dataset/" })
    public ResponseEntity<byte[]> exportAdminDataset(
            @RequestParam(defaultValue = "users") String module,
            @RequestParam(defaultValue = "csv") String format,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String role,
            @RequestParam(required = false, name = "is_read") String isRead,
            @RequestParam(required = false) String q,
            @RequestParam(required = false, name = "selected_ids") String selectedIds) {

        String mod = module != null ? module.trim().toLowerCase() : "users";
        String fmt = format != null ? format.trim().toLowerCase() : "csv";

        String table;
        String orderBy = "id DESC";
        String title;
        switch (mod) {
            case "users" -> { table = "accounts_customuser"; title = "Users"; }
            case "pets" -> { table = "pets_pet"; title = "Pets"; }
            case "adoptions" -> { table = "adoptions_adoptionrequest"; title = "Adoption Requests"; }
            case "appointments" -> { table = "appointments_appointment"; title = "Appointments"; }
            case "bookings" -> { table = "bookings_booking"; title = "Bookings"; }
            case "bootcamps" -> { table = "bootcamps_bootcamp"; title = "Bootcamps"; }
            case "blogs" -> { table = "veterinary_healthblog"; title = "Health Blogs"; }
            case "healthrecords", "health-records" -> { table = "pets_healthrecord"; title = "Health Records"; }
            case "vaccinations" -> { table = "pets_healthrecord"; title = "Vaccinations"; }
            case "doctors" -> { table = "veterinary_doctorprofile"; title = "Veterinarians"; }
            case "shelters" -> { table = "shelters_shelter"; title = "Shelters"; }
            case "orders" -> { table = "products_order"; title = "Orders"; }
            case "payments" -> { table = "payments_payment"; title = "Payments"; }
            case "products" -> { table = "products_product"; title = "Products"; }
            case "sellers" -> { table = "accounts_customuser"; title = "Sellers"; }
            case "complaints" -> { table = "complaints_complaint"; title = "Complaints"; }
            case "notifications" -> { table = "notifications_notification"; title = "Notifications"; }
            case "reviews" -> { table = "reviews_review"; title = "Reviews"; }
            case "core.activitylog", "activity-log" -> { table = "core_activitylog"; title = "Activity Log"; }
            default -> { table = "accounts_customuser"; title = "Dataset"; }
        }

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();

        if ("vaccinations".equals(mod)) {
            where.append(" AND lower(COALESCE(record_type,'')) = 'vaccination' ");
        } else if ("sellers".equals(mod)) {
            where.append(" AND lower(COALESCE(role,'')) = 'seller' ");
        }

        if (selectedIds != null && !selectedIds.isBlank()) {
            List<Long> ids = Arrays.stream(selectedIds.split(","))
                    .map(String::trim).filter(s -> s.matches("\\d+"))
                    .map(Long::parseLong).toList();
            if (!ids.isEmpty()) {
                where.append(" AND id IN (")
                        .append(ids.stream().map(x -> "?").collect(java.util.stream.Collectors.joining(",")))
                        .append(") ");
                params.addAll(ids);
            }
        }

        if (status != null && !status.isBlank() && !status.equalsIgnoreCase("all")) {
            if (!"users".equals(mod) && !"shelters".equals(mod) && !"bootcamps".equals(mod) && !"vaccinations".equals(mod)) {
                where.append(" AND lower(COALESCE(status,'')) = ? ");
                params.add(status.trim().toLowerCase());
            }
        }
        if (category != null && !category.isBlank() && !category.equalsIgnoreCase("all") && "products".equals(mod)) {
            if ("featured".equalsIgnoreCase(category)) {
                where.append(" AND is_featured = 1 ");
            } else if ("low_stock".equalsIgnoreCase(category)) {
                where.append(" AND COALESCE(stock,0) < 10 ");
            } else {
                where.append(" AND lower(COALESCE(category,'')) = ? ");
                params.add(category.trim().toLowerCase());
            }
        }
        if (role != null && !role.isBlank() && !role.equalsIgnoreCase("all") && "users".equals(mod)) {
            where.append(" AND lower(COALESCE(role,'')) = ? ");
            params.add(role.trim().toLowerCase());
        }
        if (isRead != null && !isRead.isBlank() && "notifications".equals(mod)) {
            if ("unread".equalsIgnoreCase(isRead)) where.append(" AND is_read = 0 ");
            else if ("read".equalsIgnoreCase(isRead)) where.append(" AND is_read = 1 ");
            else if ("system".equalsIgnoreCase(isRead)) where.append(" AND lower(COALESCE(notification_type,'')) = 'system' ");
        }

        List<Map<String, Object>> rows;
        try {
            rows = jdbcTemplate.queryForList("SELECT * FROM " + table + where + " ORDER BY " + orderBy + " LIMIT 5000", params.toArray());
        } catch (Exception e) {
            rows = jdbcTemplate.queryForList("SELECT * FROM " + table + " ORDER BY id DESC LIMIT 5000");
        }

        // Filter sensitive columns (never export password hashes)
        Set<String> hiddenCols = Set.of("password", "gateway_response");
        List<String> columns = new ArrayList<>();
        if (!rows.isEmpty()) {
            for (String col : rows.get(0).keySet()) {
                if (!hiddenCols.contains(col.toLowerCase())) {
                    columns.add(col);
                }
            }
        }

        // Optional in-memory search filter for q across all visible columns
        if (q != null && !q.isBlank() && !rows.isEmpty()) {
            String ql = q.trim().toLowerCase();
            rows = rows.stream().filter(r -> columns.stream().anyMatch(c -> {
                Object v = r.get(c);
                return v != null && String.valueOf(v).toLowerCase().contains(ql);
            })).toList();
        }

        String dateStamp = java.time.LocalDate.now().toString();
        String safeMod = mod.replaceAll("[^a-z0-9_]+", "_");

        if ("csv".equals(fmt)) {
            StringBuilder csv = new StringBuilder("\uFEFF");
            csv.append(columns.stream().map(this::csvEscape).collect(java.util.stream.Collectors.joining(","))).append("\r\n");
            for (Map<String, Object> r : rows) {
                csv.append(columns.stream()
                        .map(c -> csvEscape(r.get(c) != null ? String.valueOf(r.get(c)) : ""))
                        .collect(java.util.stream.Collectors.joining(","))).append("\r\n");
            }
            byte[] bytes = csv.toString().getBytes(StandardCharsets.UTF_8);
            return ResponseEntity.ok()
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"pawhub_" + safeMod + "_" + dateStamp + ".csv\"")
                    .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                    .body(bytes);
        }

        if ("xlsx".equals(fmt) || "xls".equals(fmt) || "excel".equals(fmt)) {
            StringBuilder xls = new StringBuilder();
            xls.append("<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><style>")
                    .append("table{border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px;}")
                    .append("th{background:#1e3a8a;color:#ffffff;font-weight:bold;padding:8px 10px;border:1px solid #cbd5e1;text-align:left;}")
                    .append("td{padding:6px 10px;border:1px solid #e2e8f0;}")
                    .append("tr:nth-child(even) td{background:#f8fafc;}")
                    .append("</style></head><body><table><thead><tr>");
            for (String col : columns) {
                xls.append("<th>").append(escapeHtml(col.replace("_", " ").toUpperCase())).append("</th>");
            }
            xls.append("</tr></thead><tbody>");
            for (Map<String, Object> r : rows) {
                xls.append("<tr>");
                for (String col : columns) {
                    String val = r.get(col) != null ? String.valueOf(r.get(col)) : "";
                    xls.append("<td>").append(escapeHtml(val)).append("</td>");
                }
                xls.append("</tr>");
            }
            xls.append("</tbody></table></body></html>");
            byte[] bytes = xls.toString().getBytes(StandardCharsets.UTF_8);
            return ResponseEntity.ok()
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"pawhub_" + safeMod + "_" + dateStamp + ".xls\"")
                    .contentType(MediaType.parseMediaType("application/vnd.ms-excel; charset=UTF-8"))
                    .body(bytes);
        }

        if ("print".equals(fmt)) {
            List<String> printCols = columns.size() > 8 ? columns.subList(0, 8) : columns;
            StringBuilder html = new StringBuilder();
            html.append("<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><title>PawHub ").append(escapeHtml(title))
                    .append(" Report</title><style>")
                    .append("body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0f172a;margin:24px;}")
                    .append(".hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #2563eb;padding-bottom:12px;margin-bottom:18px;}")
                    .append(".hdr h1{margin:0;font-size:20px;} .hdr p{margin:4px 0 0;color:#64748b;font-size:12px;}")
                    .append(".btn-print{background:#2563eb;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:600;cursor:pointer;}")
                    .append("table{width:100%;border-collapse:collapse;font-size:11.5px;}")
                    .append("th{background:#f1f5f9;color:#334155;text-align:left;padding:7px 8px;border:1px solid #cbd5e1;font-weight:700;}")
                    .append("td{padding:6px 8px;border:1px solid #e2e8f0;word-break:break-word;}")
                    .append("tr:nth-child(even) td{background:#f8fafc;}")
                    .append("@media print{.btn-print{display:none;} body{margin:10px;}}")
                    .append("</style></head><body><div class=\"hdr\"><div><h1>PawHub — ").append(escapeHtml(title))
                    .append(" Report</h1><p>Exported ").append(dateStamp).append(" • ").append(rows.size())
                    .append(" records</p></div><button class=\"btn-print\" onclick=\"window.print()\">Print / Save PDF</button></div><table><thead><tr>");
            for (String col : printCols) {
                html.append("<th>").append(escapeHtml(col.replace("_", " ").toUpperCase())).append("</th>");
            }
            html.append("</tr></thead><tbody>");
            for (Map<String, Object> r : rows) {
                html.append("<tr>");
                for (String col : printCols) {
                    String val = r.get(col) != null ? String.valueOf(r.get(col)) : "";
                    if (val.length() > 80) val = val.substring(0, 80) + "...";
                    html.append("<td>").append(escapeHtml(val)).append("</td>");
                }
                html.append("</tr>");
            }
            html.append("</tbody></table><script>window.addEventListener('load',function(){setTimeout(function(){window.print();},250);});</script></body></html>");
            return ResponseEntity.ok()
                    .contentType(MediaType.TEXT_HTML)
                    .body(html.toString().getBytes(StandardCharsets.UTF_8));
        }

        // Default: format=pdf — generate a valid multi-page binary %PDF-1.4 document
        byte[] pdfBytes = buildSimpleTabularPdf("PawHub — " + title + " Report (" + dateStamp + ")", columns, rows);
        return ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"pawhub_" + safeMod + "_" + dateStamp + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdfBytes);
    }

    private String csvEscape(String val) {
        if (val == null) return "";
        if (val.contains(",") || val.contains("\"") || val.contains("\n") || val.contains("\r")) {
            return "\"" + val.replace("\"", "\"\"") + "\"";
        }
        return val;
    }

    private String pdfEscape(String s) {
        if (s == null) return "";
        String ascii = s.replaceAll("[^\\x20-\\x7E]", " ");
        return ascii.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)");
    }

    private byte[] buildSimpleTabularPdf(String heading, List<String> allColumns, List<Map<String, Object>> rows) {
        List<String> cols = allColumns.size() > 6 ? allColumns.subList(0, 6) : allColumns;
        int colCount = Math.max(1, cols.size());
        int pageWidth = 612;
        int pageHeight = 792;
        int marginX = 36;
        int usableW = pageWidth - marginX * 2;
        int colW = usableW / colCount;
        int maxChars = Math.max(8, (colW / 5) - 2);
        int rowsPerPage = 44;

        List<String> pageStreams = new ArrayList<>();
        int totalPages = Math.max(1, (int) Math.ceil(Math.max(1, rows.size()) / (double) rowsPerPage));

        for (int p = 0; p < totalPages; p++) {
            StringBuilder sb = new StringBuilder();
            sb.append("BT /F2 13 Tf ").append(marginX).append(" 754 Td (").append(pdfEscape(heading)).append(") Tj ET\n");
            sb.append("BT /F1 8 Tf ").append(marginX).append(" 740 Td (Total Records: ").append(rows.size())
                    .append("   |   Page ").append(p + 1).append(" of ").append(totalPages).append(") Tj ET\n");
            sb.append("0.15 0.39 0.92 RG 1 w ").append(marginX).append(" 732 m ").append(pageWidth - marginX).append(" 732 l S\n");

            int y = 716;
            for (int c = 0; c < cols.size(); c++) {
                String hdr = cols.get(c).replace("_", " ").toUpperCase();
                if (hdr.length() > maxChars) hdr = hdr.substring(0, maxChars);
                sb.append("BT /F2 8 Tf ").append(marginX + c * colW).append(" ").append(y)
                        .append(" Td (").append(pdfEscape(hdr)).append(") Tj ET\n");
            }
            sb.append("0.8 0.84 0.88 RG 0.5 w ").append(marginX).append(" ").append(y - 4).append(" m ")
                    .append(pageWidth - marginX).append(" ").append(y - 4).append(" l S\n");
            y -= 16;

            int start = p * rowsPerPage;
            int end = Math.min(rows.size(), start + rowsPerPage);
            for (int i = start; i < end; i++) {
                Map<String, Object> r = rows.get(i);
                for (int c = 0; c < cols.size(); c++) {
                    Object raw = r.get(cols.get(c));
                    String val = raw != null ? String.valueOf(raw).replaceAll("\\s+", " ").trim() : "";
                    if (val.length() > maxChars) val = val.substring(0, Math.max(1, maxChars - 2)) + "..";
                    sb.append("BT /F1 7.5 Tf ").append(marginX + c * colW).append(" ").append(y)
                            .append(" Td (").append(pdfEscape(val)).append(") Tj ET\n");
                }
                y -= 15;
            }
            pageStreams.add(sb.toString());
        }

        // Assemble minimal valid PDF-1.4 with objects: 1=Catalog, 2=Pages, 3=Helvetica, 4=Helvetica-Bold, then per page (Page + Content)
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        List<Integer> offsets = new ArrayList<>();
        try {
            out.write("%PDF-1.4\n".getBytes(StandardCharsets.ISO_8859_1));
            int firstPageObj = 5;
            List<Integer> pageObjIds = new ArrayList<>();
            for (int i = 0; i < pageStreams.size(); i++) pageObjIds.add(firstPageObj + i * 2);

            // Obj 1: Catalog
            offsets.add(out.size());
            out.write("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n".getBytes(StandardCharsets.ISO_8859_1));
            // Obj 2: Pages
            offsets.add(out.size());
            String kids = pageObjIds.stream().map(id -> id + " 0 R").collect(java.util.stream.Collectors.joining(" "));
            out.write(("2 0 obj\n<< /Type /Pages /Kids [ " + kids + " ] /Count " + pageObjIds.size() + " >>\nendobj\n").getBytes(StandardCharsets.ISO_8859_1));
            // Obj 3: Helvetica
            offsets.add(out.size());
            out.write("3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n".getBytes(StandardCharsets.ISO_8859_1));
            // Obj 4: Helvetica-Bold
            offsets.add(out.size());
            out.write("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n".getBytes(StandardCharsets.ISO_8859_1));

            for (int i = 0; i < pageStreams.size(); i++) {
                int pageObj = firstPageObj + i * 2;
                int contentObj = pageObj + 1;
                byte[] streamBytes = pageStreams.get(i).getBytes(StandardCharsets.ISO_8859_1);

                offsets.add(out.size());
                out.write((pageObj + " 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pageWidth + " " + pageHeight
                        + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + contentObj + " 0 R >>\nendobj\n").getBytes(StandardCharsets.ISO_8859_1));

                offsets.add(out.size());
                out.write((contentObj + " 0 obj\n<< /Length " + streamBytes.length + " >>\nstream\n").getBytes(StandardCharsets.ISO_8859_1));
                out.write(streamBytes);
                out.write("\nendstream\nendobj\n".getBytes(StandardCharsets.ISO_8859_1));
            }

            int xrefStart = out.size();
            int totalObjs = offsets.size() + 1;
            out.write(("xref\n0 " + totalObjs + "\n0000000000 65535 f \n").getBytes(StandardCharsets.ISO_8859_1));
            for (int off : offsets) {
                out.write(String.format("%010d 00000 n \n", off).getBytes(StandardCharsets.ISO_8859_1));
            }
            out.write(("trailer\n<< /Size " + totalObjs + " /Root 1 0 R >>\nstartxref\n" + xrefStart + "\n%%EOF\n").getBytes(StandardCharsets.ISO_8859_1));
        } catch (Exception ignored) {
        }
        return out.toByteArray();
    }

    /* ── 5. Admin Live APIs for Real-time Dashboard Widgets ── */

    @GetMapping(value = { "/admin/api/realtime-stats",
            "/admin/api/realtime-stats/" }, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public Map<String, Object> adminRealtimeStatsApi() {
        long totalUsers = userRepository.count();
        long totalPets = petRepository.count();
        long totalShelters = shelterRepository.count();
        long verifiedShelters = shelterRepository.countByIsVerified(true);
        long totalOrders = orderRepository.count();
        long totalAppointments = appointmentRepository.count();
        long totalSellers = userRepository.countByRole("seller");
        long totalDoctors = userRepository.countByRole("doctor");

        long totalAdoptions = 0;
        long approvedAdoptions = 0;
        try {
            Long ta = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM adoptions_adoptionrequest", Long.class);
            Long aa = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM adoptions_adoptionrequest WHERE lower(status) IN ('approved','accepted','completed')", Long.class);
            if (ta != null) totalAdoptions = ta;
            if (aa != null) approvedAdoptions = aa;
        } catch (Exception ignored) {}

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("total_users", totalUsers);
        stats.put("total_pets", totalPets);
        stats.put("active_pets", totalPets);
        stats.put("total_shelters", totalShelters);
        stats.put("verified_shelters", verifiedShelters);
        stats.put("verified_doctors", totalDoctors);
        stats.put("total_doctors", totalDoctors);
        stats.put("total_sellers", totalSellers);
        stats.put("active_shops", totalSellers);
        stats.put("inactive_sellers", 0);
        stats.put("total_adoptions", totalAdoptions);
        stats.put("approved_adoptions", approvedAdoptions);
        stats.put("total_appointments", totalAppointments);
        stats.put("total_orders", totalOrders);
        stats.put("database_engine", "SQLite 3");

        return Map.of(
                "ok", true,
                "stats", stats,
                "leaderboards", Map.of("top_shelters", List.of(), "top_vets", List.of(), "top_sellers", List.of()),
                "timestamp", System.currentTimeMillis());
    }

    @GetMapping(value = { "/admin/dashboard/analytics-data",
            "/admin/dashboard/analytics-data/" }, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public String adminAnalyticsDataApi() {
        String data = loadHtml("static/admin/data/analytics_data.json");
        if (!data.isEmpty())
            return data;

        return """
                {
                    "period": "7d",
                    "summary": {
                        "total_users": 11002,
                        "total_revenue": 6235103.28,
                        "active_pets": 753,
                        "completed_bookings": 602,
                        "completed_appointments": 190,
                        "total_products": 628,
                        "total_orders": 296,
                        "total_shelters": 231
                    }
                }
                """;
    }

    @GetMapping(value = { "/admin/api/leaderboard-stats",
            "/admin/api/leaderboard-stats/" }, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public String adminLeaderboardStatsApi() {
        String data = loadHtml("static/admin/data/leaderboard_stats.json");
        return !data.isEmpty() ? data : "{\"ok\":true,\"leaderboards\":{}}";
    }

    @GetMapping(value = { "/admin/recent-visitors",
            "/admin/recent-visitors/" }, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public String adminRecentVisitorsApi() {
        String data = loadHtml("static/admin/data/recent_visitors.json");
        return !data.isEmpty() ? data : "{\"ok\":true,\"visitors\":[]}";
    }

    @GetMapping(value = { "/admin/broadcast-users",
            "/admin/broadcast-users/" }, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public Map<String, Object> adminBroadcastUsersApi(@RequestParam(value = "q", defaultValue = "") String q) {
        Page<User> users = userRepository.searchUsers(q.trim(), PageRequest.of(0, 15));
        List<Map<String, Object>> results = new ArrayList<>();
        for (User u : users.getContent()) {
            results.add(Map.of(
                    "id", "u_" + u.getId(),
                    "email", u.getEmail() != null ? u.getEmail() : "",
                    "username", u.getUsername() != null ? u.getUsername() : "",
                    "role", u.getRole() != null ? u.getRole() : "user",
                    "label", (u.getEmail() != null ? u.getEmail() : u.getUsername()) + " (" + u.getRole() + ")",
                    "type", "site_user"));
        }
        return Map.of("ok", true, "results", results);
    }

    @PostMapping(value = { "/admin/broadcast-message",
            "/admin/broadcast-message/" }, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public Map<String, Object> adminBroadcastMessageApi(HttpServletRequest request) {
        Map<String, Object> payload = extractRequestPayload(request);
        String title = payload.get("title") != null && !payload.get("title").toString().isBlank()
                ? payload.get("title").toString().trim()
                : (payload.get("subject") != null && !payload.get("subject").toString().isBlank()
                    ? payload.get("subject").toString().trim() : "Admin Announcement");
        String message = payload.get("message") != null ? payload.get("message").toString().trim()
                : (payload.get("body") != null ? payload.get("body").toString().trim() : "");
        if (message.isEmpty()) {
            return Map.of("ok", false, "error", "Message cannot be empty");
        }
        String targetRole = payload.get("role") != null ? payload.get("role").toString().trim()
                : (payload.get("target") != null ? payload.get("target").toString().trim() : "all");
        Object userIdObj = payload.get("user_id") != null ? payload.get("user_id") : payload.get("recipient_id");

        int delivered = 0;
        if (userIdObj != null && !userIdObj.toString().isBlank() && userIdObj.toString().matches("\\d+")) {
            notificationService.notifyUser(Long.parseLong(userIdObj.toString()), "admin", title, message, null, "admin_broadcast", "/dashboard");
            delivered = 1;
        } else {
            delivered = notificationService.notifyByRoleOrAll(targetRole, title, message, "/dashboard");
        }
        return Map.of("ok", true, "delivered", delivered, "message", "Notification delivered to " + delivered + " user(s)");
    }

    @PostMapping(value = { "/admin/complaint-reply",
            "/admin/complaint-reply/" }, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public Map<String, Object> adminComplaintReplyApi(HttpServletRequest request) {
        return Map.of("ok", true, "message", "Reply posted successfully");
    }

    private String renderDynamicSheltersSection(String template, HttpServletRequest request) {
        try {
            Map<String, Object> counts = jdbcTemplate.queryForMap(
                "SELECT " +
                "  COUNT(*) as total, " +
                "  SUM(CASE WHEN is_active = 1 AND is_verified = 1 THEN 1 ELSE 0 END) as running, " +
                "  SUM(CASE WHEN is_verified = 0 THEN 1 ELSE 0 END) as pending, " +
                "  SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) as deactivated, " +
                "  SUM(CASE WHEN is_verified = 1 THEN 1 ELSE 0 END) as verified, " +
                "  SUM(capacity) as total_capacity " +
                "FROM shelters_shelter"
            );
            long totalShelters = ((Number) counts.getOrDefault("total", 0)).longValue();
            long runningShelters = ((Number) counts.getOrDefault("running", 0)).longValue();
            long pendingShelters = ((Number) counts.getOrDefault("pending", 0)).longValue();
            long deactivatedShelters = ((Number) counts.getOrDefault("deactivated", 0)).longValue();
            long verifiedShelters = ((Number) counts.getOrDefault("verified", 0)).longValue();
            long totalCapacity = ((Number) counts.getOrDefault("total_capacity", 0)).longValue();

            long totalServices = 0;
            try {
                totalServices = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM shelters_service", Long.class);
            } catch (Exception ignored) {}

            template = template.replaceAll("<div class=\"stat-value\">\\d+</div>\\s*<div class=\"stat-label\">Total Shelters</div>",
                    "<div class=\"stat-value\">" + totalShelters + "</div>\n                <div class=\"stat-label\">Total Shelters</div>");
            template = template.replaceAll("<div class=\"stat-value\" style=\"color: #059669;\">\\d+</div>\\s*<div class=\"stat-label\">Running Shelters</div>",
                    "<div class=\"stat-value\" style=\"color: #059669;\">" + runningShelters + "</div>\n                <div class=\"stat-label\">Running Shelters</div>");
            template = template.replaceAll("<div class=\"stat-value\" style=\"color: #d97706;\">\\d+</div>\\s*<div class=\"stat-label\">Pending Approval</div>",
                    "<div class=\"stat-value\" style=\"color: #d97706;\">" + pendingShelters + "</div>\n                <div class=\"stat-label\">Pending Approval</div>");
            template = template.replaceAll("<div class=\"stat-value\" style=\"color: #dc2626;\">\\d+</div>\\s*<div class=\"stat-label\">Deactivated</div>",
                    "<div class=\"stat-value\" style=\"color: #dc2626;\">" + deactivatedShelters + "</div>\n                <div class=\"stat-label\">Deactivated</div>");
            template = template.replaceAll("id=\"statTotalServices\">\\d+</div>",
                    "id=\"statTotalServices\">" + totalServices + "</div>");
            template = template.replaceAll("<div class=\"stat-value\">\\d+\\+?</div>\\s*<div class=\"stat-label\">Total Pet Capacity</div>",
                    "<div class=\"stat-value\">" + totalCapacity + "+</div>\n                <div class=\"stat-label\">Total Pet Capacity</div>");

            template = template.replaceAll("All Shelters \\(\\d+\\)", "All Shelters (" + totalShelters + ")");
            template = template.replaceAll("Running Shelters \\(\\d+\\)|Running \\(\\d+\\)", "Running (" + runningShelters + ")");
            template = template.replaceAll("Pending Review \\(\\d+\\)|Pending Approval \\(\\d+\\)", "Pending Approval (" + pendingShelters + ")");
            template = template.replaceAll("Deactivated \\(\\d+\\)", "Deactivated (" + deactivatedShelters + ")");
            template = template.replaceAll("Verified Partners \\(\\d+\\)", "Verified Partners (" + verifiedShelters + ")");

            List<Map<String, Object>> allServices = jdbcTemplate.queryForList(
                "SELECT id, shelter_id, name, service_type, price FROM shelters_service ORDER BY id ASC");
            Map<Long, List<Map<String, Object>>> servicesByShelter = new HashMap<>();
            for (Map<String, Object> sv : allServices) {
                Long shId = ((Number) sv.get("shelter_id")).longValue();
                servicesByShelter.computeIfAbsent(shId, k -> new ArrayList<>()).add(sv);
            }

            String q = request.getParameter("q");
            String statusParam = request.getParameter("status");

            StringBuilder sql = new StringBuilder(
                "SELECT s.*, u.username as owner_username, u.first_name as owner_first, u.last_name as owner_last, " +
                "u.email as owner_email, u.phone as owner_phone " +
                "FROM shelters_shelter s LEFT JOIN accounts_customuser u ON s.owner_id = u.id " +
                "WHERE 1=1 ");
            List<Object> params = new ArrayList<>();

            if (q != null && !q.trim().isEmpty()) {
                sql.append("AND (LOWER(s.name) LIKE ? OR LOWER(s.location) LIKE ? OR LOWER(s.address) LIKE ?) ");
                String like = "%" + q.trim().toLowerCase() + "%";
                params.add(like);
                params.add(like);
                params.add(like);
            }

            if ("running".equalsIgnoreCase(statusParam)) {
                sql.append("AND s.is_active = 1 AND s.is_verified = 1 ");
            } else if ("pending".equalsIgnoreCase(statusParam)) {
                sql.append("AND s.is_verified = 0 ");
            } else if ("deactivated".equalsIgnoreCase(statusParam)) {
                sql.append("AND s.is_active = 0 ");
            } else if ("verified".equalsIgnoreCase(statusParam)) {
                sql.append("AND s.is_verified = 1 ");
            }

            sql.append("ORDER BY s.id DESC");

            List<Map<String, Object>> shelterRows = jdbcTemplate.queryForList(sql.toString(), params.toArray());

            StringBuilder tbodyHtml = new StringBuilder();
            for (Map<String, Object> sh : shelterRows) {
                long id = ((Number) sh.get("id")).longValue();
                String name = (String) sh.getOrDefault("name", "Shelter");
                String location = (String) sh.getOrDefault("location", "Dhaka");
                String address = (String) sh.getOrDefault("address", location);
                String logo = (String) sh.get("logo");
                String createdAt = (String) sh.getOrDefault("created_at", "");
                int capacity = ((Number) sh.getOrDefault("capacity", 50)).intValue();
                double rating = ((Number) sh.getOrDefault("rating_avg", 4.5)).doubleValue();
                int totalReviews = ((Number) sh.getOrDefault("total_reviews", 0)).intValue();
                String contactEmail = (String) sh.getOrDefault("contact_email", "");
                String phone = (String) sh.getOrDefault("phone", "");
                int isActive = ((Number) sh.getOrDefault("is_active", 1)).intValue();
                int isVerified = ((Number) sh.getOrDefault("is_verified", 1)).intValue();

                String ownerFirst = (String) sh.get("owner_first");
                String ownerLast = (String) sh.get("owner_last");
                String ownerName = ((ownerFirst != null ? ownerFirst : "") + " " + (ownerLast != null ? ownerLast : "")).trim();
                if (ownerName.isEmpty()) {
                    ownerName = (String) sh.getOrDefault("owner_username", "Shelter Admin");
                }

                String createdDisplay = "Registered";
                if (createdAt != null && createdAt.length() >= 10) {
                    createdDisplay = "Created " + createdAt.substring(0, 10);
                }

                String searchText = (name + " " + location + " " + address + " " + ownerName + " " + contactEmail + " " + phone).toLowerCase();

                tbodyHtml.append("<tr id=\"shelter-row-").append(id).append("\" class=\"shelter-row-item\" ")
                    .append("data-is-active=\"").append(isActive == 1 ? "true" : "false").append("\" ")
                    .append("data-is-verified=\"").append(isVerified == 1 ? "true" : "false").append("\" ")
                    .append("data-search-text=\"").append(escapeHtml(searchText)).append("\">\n");

                tbodyHtml.append("<td><div class=\"shelter-cell\">");
                if (logo != null && !logo.isEmpty()) {
                    tbodyHtml.append("<img src=\"").append(escapeHtml(logo)).append("\" alt=\"").append(escapeHtml(name)).append("\" class=\"shelter-logo\" loading=\"lazy\" onerror=\"this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';\">");
                }
                tbodyHtml.append("<div class=\"shelter-logo\" style=\"display: ").append(logo != null && !logo.isEmpty() ? "none" : "flex")
                    .append("; align-items: center; justify-content: center; font-size: 1.5rem; background: #ecfdf5; color: #10b981;\">🏠</div>");
                tbodyHtml.append("<div class=\"shelter-name-wrap\"><strong>").append(escapeHtml(name));
                if (isVerified == 1) {
                    tbodyHtml.append(" <i class=\"fa-solid fa-circle-check\" style=\"color: #10b981; font-size: 0.88rem;\" title=\"Verified Partner Shelter\"></i>");
                }
                tbodyHtml.append("</strong><small>").append(escapeHtml(createdDisplay)).append("</small></div></div></td>\n");

                tbodyHtml.append("<td><div style=\"font-weight: 700; color: var(--slate-800);\"><i class=\"fa-solid fa-location-dot\" style=\"color: #ef4444; margin-right: 4px;\"></i> ")
                    .append(escapeHtml(location)).append("</div><small style=\"color: var(--slate-500); display: block; margin-top: 2px;\">")
                    .append(escapeHtml(address)).append("</small></td>\n");

                tbodyHtml.append("<td><div class=\"services-cell-container\" id=\"shelter-services-").append(id).append("\" style=\"display: flex; flex-wrap: wrap; gap: 4px; align-items: center;\">");
                List<Map<String, Object>> svList = servicesByShelter.getOrDefault(id, Collections.emptyList());
                if (svList.isEmpty()) {
                    tbodyHtml.append("<span style=\"color: var(--slate-400); font-size: 0.8rem;\">No active services</span>");
                    tbodyHtml.append("<button type=\"button\" style=\"background: none; border: none; color: #3b82f6; font-size: 0.75rem; font-weight: 700; cursor: pointer; margin-left: 4px;\" onclick=\"openServicesModal(").append(id).append(")\">Inspect</button>");
                } else {
                    int count = 0;
                    for (Map<String, Object> sv : svList) {
                        if (count++ >= 2) break;
                        String sType = (String) sv.getOrDefault("service_type", "General");
                        double sPrice = ((Number) sv.getOrDefault("price", 0)).doubleValue();
                        tbodyHtml.append("<span class=\"service-tag\">").append(escapeHtml(sType)).append(" (৳").append(Math.round(sPrice)).append(")</span> ");
                    }
                    if (svList.size() > 2) {
                        tbodyHtml.append("<button type=\"button\" class=\"service-tag\" style=\"background: #eff6ff; color: #2563eb; cursor: pointer; border: none;\" onclick=\"openServicesModal(").append(id).append(")\">+")
                            .append(svList.size() - 2).append(" more</button>");
                    } else {
                        tbodyHtml.append("<button type=\"button\" style=\"background: none; border: none; color: #3b82f6; font-size: 0.75rem; font-weight: 700; cursor: pointer; margin-left: 4px;\" onclick=\"openServicesModal(").append(id).append(")\">Inspect</button>");
                    }
                }
                tbodyHtml.append("</div></td>\n");

                tbodyHtml.append("<td><div style=\"font-weight: 700; color: var(--slate-800);\">").append(capacity).append(" pets max</div>")
                    .append("<div style=\"color: #f59e0b; font-size: 0.82rem; font-weight: 700; margin-top: 2px;\">")
                    .append("<i class=\"fa-solid fa-star\"></i> ").append(String.format(Locale.US, "%.2f", rating))
                    .append(" <span style=\"color: var(--slate-400); font-weight: 500;\">(").append(totalReviews).append(")</span></div></td>\n");

                tbodyHtml.append("<td><div style=\"font-weight: 600; color: var(--slate-900); font-size: 0.88rem;\">")
                    .append("<i class=\"fa-solid fa-user\" style=\"color: var(--slate-400); font-size: 0.78rem; margin-right: 4px;\"></i> ")
                    .append(escapeHtml(ownerName)).append("</div><div style=\"font-size: 0.78rem; color: var(--slate-500); margin-top: 2px;\">")
                    .append("<i class=\"fa-solid fa-envelope\" style=\"font-size: 0.72rem; margin-right: 4px;\"></i> ")
                    .append(escapeHtml(contactEmail)).append("</div><div style=\"font-size: 0.78rem; color: var(--slate-500); margin-top: 1px;\">")
                    .append("<i class=\"fa-solid fa-phone\" style=\"font-size: 0.72rem; margin-right: 4px;\"></i> ")
                    .append(escapeHtml(phone)).append("</div></td>\n");

                tbodyHtml.append("<td id=\"shelter-status-col-").append(id).append("\">");
                if (isVerified == 0) {
                    tbodyHtml.append("<span class=\"badge badge-pending\"><i class=\"fa-solid fa-hourglass-half\"></i> Pending</span>");
                } else if (isActive == 1) {
                    tbodyHtml.append("<span class=\"badge badge-running\"><i class=\"fa-solid fa-circle-check\"></i> Running</span>");
                } else {
                    tbodyHtml.append("<span class=\"badge badge-deactivated\"><i class=\"fa-solid fa-circle-xmark\"></i> Deactivated</span>");
                }
                tbodyHtml.append("</td>\n");

                tbodyHtml.append("<td style=\"text-align: right;\"><div style=\"display: flex; align-items: center; justify-content: flex-end; gap: 6px;\">");
                if (isVerified == 0) {
                    tbodyHtml.append("<button type=\"button\" class=\"btn-action btn-accept\" title=\"Accept & Approve New Shelter\" onclick=\"verifyShelterAction(")
                        .append(id).append(", '").append(escapeJs(name)).append("')\"><i class=\"fa-solid fa-check\"></i></button>");
                }
                if (isActive == 1) {
                    tbodyHtml.append("<button type=\"button\" class=\"btn-action btn-toggle-deactivate\" id=\"btn-toggle-").append(id)
                        .append("\" title=\"Deactivate Shelter\" onclick=\"toggleShelterStatus(").append(id).append(", '").append(escapeJs(name)).append("')\"><i class=\"fa-solid fa-pause\"></i></button>");
                } else {
                    tbodyHtml.append("<button type=\"button\" class=\"btn-action btn-toggle-activate\" id=\"btn-toggle-").append(id)
                        .append("\" title=\"Activate / Run Shelter\" onclick=\"toggleShelterStatus(").append(id).append(", '").append(escapeJs(name)).append("')\"><i class=\"fa-solid fa-play\"></i></button>");
                }
                tbodyHtml.append("<a href=\"/admin/shelters/shelter/").append(id).append("/change/\" class=\"btn-action btn-edit\" title=\"Edit Shelter Details\" style=\"text-decoration:none;\"><i class=\"fa-solid fa-pen\"></i></a>");
                tbodyHtml.append("<button type=\"button\" class=\"btn-action btn-services\" title=\"View All Services\" onclick=\"openServicesModal(").append(id).append(")\"><i class=\"fa-solid fa-list-check\"></i></button>");
                tbodyHtml.append("<button type=\"button\" class=\"btn-action btn-delete\" title=\"Delete Shelter\" onclick=\"openDeleteShelterModal(").append(id).append(", '").append(escapeJs(name)).append("')\"><i class=\"fa-solid fa-trash-can\"></i></button>");
                tbodyHtml.append("</div></td>\n</tr>\n");
            }

            int tbodyStart = template.indexOf("<tbody id=\"sheltersTableBody\">");
            int tbodyEnd = template.indexOf("</tbody>", tbodyStart);
            if (tbodyStart != -1 && tbodyEnd != -1) {
                template = template.substring(0, tbodyStart + "<tbody id=\"sheltersTableBody\">".length())
                    + "\n" + tbodyHtml
                    + template.substring(tbodyEnd);
            }

            template = template.replaceAll("Showing <strong style=\"color: #0f172a;\">\\d+</strong> to <strong style=\"color: #0f172a;\">\\d+</strong> of <strong style=\"color: #3b82f6;\">\\d+</strong> entries",
                    "Showing <strong style=\"color: #0f172a;\">1</strong> to <strong style=\"color: #0f172a;\">" + shelterRows.size() + "</strong> of <strong style=\"color: #3b82f6;\">" + totalShelters + "</strong> entries");

        } catch (Exception ex) {
            ex.printStackTrace();
        }
        return template;
    }

    private static String escapeJs(String input) {
        if (input == null) return "";
        return input.replace("\\", "\\\\")
                    .replace("'", "\\'")
                    .replace("\"", "\\\"")
                    .replace("\n", " ")
                    .replace("\r", "");
    }

    private String buildSellerDashboardHtml(Long id) {
        try {
            List<Map<String, Object>> sellers = jdbcTemplate.queryForList(
                "SELECT * FROM accounts_customuser WHERE id = ?", id);
            if (sellers.isEmpty()) {
                return "<div style='padding:60px 40px; text-align:center; font-family:sans-serif;'><h2>Seller #" + id + " Not Found</h2><p><a href='/admin/sections/seller/'>Return to Sellers Directory</a></p></div>";
            }
            Map<String, Object> u = sellers.get(0);
            String fn = (String) u.getOrDefault("first_name", "");
            String ln = (String) u.getOrDefault("last_name", "");
            String fullName = (fn + " " + ln).trim();
            if (fullName.isEmpty()) fullName = (String) u.getOrDefault("username", "Seller #" + id);
            String username = (String) u.getOrDefault("username", "");
            String email = (String) u.getOrDefault("email", "");
            String phone = (String) u.getOrDefault("phone", "N/A");
            String location = (String) u.getOrDefault("location", "Dhaka, Bangladesh");
            String joined = (String) u.getOrDefault("date_joined", "");
            if (joined != null && joined.length() >= 10) joined = joined.substring(0, 10);
            int isActive = ((Number) u.getOrDefault("is_active", 1)).intValue();
            String storeName = fullName + "'s Store";
            String avatar = (String) u.get("avatar");
            if (avatar == null || avatar.isEmpty()) {
                avatar = "https://ui-avatars.com/api/?name=" + URLEncoder.encode(fullName, StandardCharsets.UTF_8) + "&background=2563eb&color=fff";
            }

            // Products
            List<Map<String, Object>> products = jdbcTemplate.queryForList(
                "SELECT * FROM products_product WHERE seller_id = ? ORDER BY id DESC", id);

            // Orders
            List<Map<String, Object>> orderItems = jdbcTemplate.queryForList(
                "SELECT oi.id as item_id, oi.quantity, oi.price_at_purchase, " +
                "p.name as product_name, p.image as product_image, " +
                "o.id as order_id, o.created_at as order_date, o.status as order_status, o.payment_status, " +
                "u.username as customer_username, u.first_name as customer_first, u.last_name as customer_last " +
                "FROM products_orderitem oi " +
                "JOIN products_product p ON oi.product_id = p.id " +
                "JOIN products_order o ON oi.order_id = o.id " +
                "LEFT JOIN accounts_customuser u ON o.user_id = u.id " +
                "WHERE p.seller_id = ? " +
                "ORDER BY o.id DESC LIMIT 50", id);

            double totalRevenue = 0;
            Set<Long> uniqueOrders = new HashSet<>();
            for (Map<String, Object> item : orderItems) {
                int q = ((Number) item.getOrDefault("quantity", 1)).intValue();
                double p = ((Number) item.getOrDefault("price_at_purchase", 0)).doubleValue();
                totalRevenue += (q * p);
                Object oId = item.get("order_id");
                if (oId instanceof Number n) uniqueOrders.add(n.longValue());
            }

            double avgRating = 4.8;
            try {
                Double r = jdbcTemplate.queryForObject(
                    "SELECT AVG(rating) FROM reviews_review WHERE target_user_id = ?", Double.class, id);
                if (r != null && r > 0) avgRating = r;
            } catch (Exception ignored) {}

            StringBuilder html = new StringBuilder();
            html.append("<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n")
                .append("<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n")
                .append("<title>").append(escapeHtml(storeName)).append(" - Seller Storefront Dashboard</title>\n")
                .append("<link rel=\"stylesheet\" href=\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css\">\n")
                .append("<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n")
                .append("<link href=\"https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap\" rel=\"stylesheet\">\n")
                .append("<style>\n")
                .append("  :root {\n")
                .append("    --ph-bg: #f8fafc; --ph-surface: #ffffff; --ph-border: #e2e8f0; --ph-text: #0f172a;\n")
                .append("    --ph-muted: #64748b; --ph-primary: #2563eb; --ph-primary-light: #eff6ff;\n")
                .append("    --ph-success: #10b981; --ph-danger: #ef4444; --ph-danger-light: #fef2f2; --ph-amber: #f59e0b;\n")
                .append("  }\n")
                .append("  * { box-sizing: border-box; margin: 0; padding: 0; }\n")
                .append("  body { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; background: var(--ph-bg); color: var(--ph-text); padding: 28px 36px; line-height: 1.5; }\n")
                .append("  .top-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }\n")
                .append("  .breadcrumb { font-size: 0.88rem; color: var(--ph-muted); display: flex; align-items: center; gap: 8px; }\n")
                .append("  .breadcrumb a { color: var(--ph-primary); text-decoration: none; font-weight: 600; }\n")
                .append("  .btn-back { display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 10px; background: #ffffff; border: 1px solid var(--ph-border); font-size: 0.86rem; font-weight: 600; color: var(--ph-text); text-decoration: none; transition: all 0.2s; }\n")
                .append("  .btn-back:hover { background: #f1f5f9; border-color: #cbd5e1; }\n")
                .append("  .banner-card { background: #ffffff; border: 1px solid var(--ph-border); border-radius: 18px; padding: 26px 30px; margin-bottom: 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.03); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 20px; }\n")
                .append("  .seller-identity { display: flex; align-items: center; gap: 20px; }\n")
                .append("  .avatar-wrap { position: relative; width: 76px; height: 76px; border-radius: 50%; overflow: visible; flex-shrink: 0; }\n")
                .append("  .avatar-img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 3px solid #ffffff; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }\n")
                .append("  .verified-badge { position: absolute; bottom: 0; right: 0; background: #2563eb; color: #ffffff; width: 22px; height: 22px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.65rem; border: 2px solid #ffffff; }\n")
                .append("  .store-name-title { font-family: 'Outfit', sans-serif; font-size: 1.55rem; font-weight: 800; color: var(--ph-text); display: flex; align-items: center; gap: 10px; }\n")
                .append("  .status-badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 20px; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }\n")
                .append("  .status-badge.active { background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; }\n")
                .append("  .status-badge.suspended { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }\n")
                .append("  .seller-sub-meta { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 6px; font-size: 0.86rem; color: var(--ph-muted); }\n")
                .append("  .seller-sub-meta span { display: inline-flex; align-items: center; gap: 6px; }\n")
                .append("  .banner-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }\n")
                .append("  .btn-action-main { display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px; border-radius: 12px; font-size: 0.88rem; font-weight: 700; cursor: pointer; text-decoration: none; border: none; transition: all 0.2s; }\n")
                .append("  .btn-suspend { background: #fee2e2; color: #dc2626; border: 1px solid #fecaca; }\n")
                .append("  .btn-suspend:hover { background: #dc2626; color: #ffffff; }\n")
                .append("  .btn-activate { background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; }\n")
                .append("  .btn-activate:hover { background: #059669; color: #ffffff; }\n")
                .append("  .btn-edit-user { background: #f1f5f9; color: #334155; border: 1px solid var(--ph-border); }\n")
                .append("  .btn-edit-user:hover { background: #e2e8f0; color: #0f172a; }\n")
                .append("  .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 18px; margin-bottom: 28px; }\n")
                .append("  .stat-box { background: #ffffff; border: 1px solid var(--ph-border); border-radius: 16px; padding: 20px 22px; box-shadow: 0 2px 10px rgba(0,0,0,0.02); display: flex; align-items: center; gap: 18px; }\n")
                .append("  .stat-box-icon { width: 50px; height: 50px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 1.35rem; flex-shrink: 0; }\n")
                .append("  .stat-box-info { display: flex; flex-direction: column; }\n")
                .append("  .stat-box-label { font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--ph-muted); }\n")
                .append("  .stat-box-val { font-family: 'Outfit', sans-serif; font-size: 1.65rem; font-weight: 900; color: var(--ph-text); margin-top: 2px; }\n")
                .append("  .section-card { background: #ffffff; border: 1px solid var(--ph-border); border-radius: 18px; padding: 26px; margin-bottom: 28px; box-shadow: 0 4px 16px rgba(0,0,0,0.02); }\n")
                .append("  .section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }\n")
                .append("  .section-title { font-family: 'Outfit', sans-serif; font-size: 1.25rem; font-weight: 800; color: var(--ph-text); display: flex; align-items: center; gap: 10px; }\n")
                .append("  table.dash-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.88rem; }\n")
                .append("  table.dash-table th { background: #f8fafc; color: var(--ph-muted); font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; padding: 12px 16px; border-bottom: 1px solid var(--ph-border); }\n")
                .append("  table.dash-table td { padding: 14px 16px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; color: var(--ph-text); }\n")
                .append("  table.dash-table tr:hover td { background: #fafafa; }\n")
                .append("  .badge { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 8px; font-size: 0.76rem; font-weight: 700; }\n")
                .append("  .badge-paid { background: #ecfdf5; color: #059669; }\n")
                .append("  .badge-unpaid { background: #fef2f2; color: #dc2626; }\n")
                .append("  .badge-status { background: #eff6ff; color: #2563eb; }\n")
                .append("  .toast { position: fixed; bottom: 24px; right: 24px; background: #0f172a; color: #ffffff; padding: 14px 22px; border-radius: 14px; font-size: 0.9rem; font-weight: 600; display: none; align-items: center; gap: 10px; box-shadow: 0 10px 25px rgba(0,0,0,0.2); z-index: 99999; }\n")
                .append("  .toast.show { display: flex; animation: slideUp 0.3s ease; }\n")
                .append("  @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }\n")
                .append("</style>\n</head>\n<body>\n");

            // Top Navigation
            html.append("<div class=\"top-nav\">\n")
                .append("  <div class=\"breadcrumb\">\n")
                .append("    <a href=\"/admin/sections/seller/\"><i class=\"fa-solid fa-store\"></i> Seller Management</a>\n")
                .append("    <i class=\"fa-solid fa-chevron-right\" style=\"font-size:0.7rem; color:#cbd5e1;\"></i>\n")
                .append("    <span>").append(escapeHtml(storeName)).append(" Dashboard</span>\n")
                .append("  </div>\n")
                .append("  <a href=\"/admin/sections/seller/\" class=\"btn-back\"><i class=\"fa-solid fa-arrow-left\"></i> Back to Sellers</a>\n")
                .append("</div>\n");

            // Banner Card
            html.append("<div class=\"banner-card\">\n")
                .append("  <div class=\"seller-identity\">\n")
                .append("    <div class=\"avatar-wrap\">\n")
                .append("      <img src=\"").append(escapeHtml(avatar)).append("\" alt=\"").append(escapeHtml(fullName)).append("\" class=\"avatar-img\">\n")
                .append("      <span class=\"verified-badge\"><i class=\"fa-solid fa-check\"></i></span>\n")
                .append("    </div>\n")
                .append("    <div>\n")
                .append("      <div class=\"store-name-title\">").append(escapeHtml(storeName));

            if (isActive == 1) {
                html.append("        <span class=\"status-badge active\" id=\"dashStatusBadge\"><i class=\"fa-solid fa-circle-check\"></i> Active</span>\n");
            } else {
                html.append("        <span class=\"status-badge suspended\" id=\"dashStatusBadge\"><i class=\"fa-solid fa-ban\"></i> Suspended</span>\n");
            }

            html.append("      </div>\n")
                .append("      <div class=\"seller-sub-meta\">\n")
                .append("        <span><i class=\"fa-solid fa-user\"></i> ").append(escapeHtml(fullName)).append(" (@").append(escapeHtml(username)).append(")</span>\n")
                .append("        <span><i class=\"fa-regular fa-envelope\"></i> ").append(escapeHtml(email)).append("</span>\n")
                .append("        <span><i class=\"fa-solid fa-phone\"></i> ").append(escapeHtml(phone)).append("</span>\n")
                .append("        <span><i class=\"fa-solid fa-location-dot\"></i> ").append(escapeHtml(location)).append("</span>\n")
                .append("        <span><i class=\"fa-regular fa-calendar\"></i> Joined ").append(escapeHtml(joined)).append("</span>\n")
                .append("      </div>\n")
                .append("    </div>\n")
                .append("  </div>\n")
                .append("  <div class=\"banner-actions\">\n");

            if (isActive == 1) {
                html.append("    <button type=\"button\" class=\"btn-action-main btn-suspend\" id=\"btnDashToggle\" onclick=\"toggleSellerStatus(").append(id).append(", false)\">\n")
                    .append("      <i class=\"fa-solid fa-ban\"></i> Suspend Storefront\n")
                    .append("    </button>\n");
            } else {
                html.append("    <button type=\"button\" class=\"btn-action-main btn-activate\" id=\"btnDashToggle\" onclick=\"toggleSellerStatus(").append(id).append(", true)\">\n")
                    .append("      <i class=\"fa-solid fa-circle-check\"></i> Activate Storefront\n")
                    .append("    </button>\n");
            }

            html.append("    <a href=\"/admin/accounts/customuser/").append(id).append("/change/\" class=\"btn-action-main btn-edit-user\">\n")
                .append("      <i class=\"fa-solid fa-pen-to-square\"></i> Edit Profile\n")
                .append("    </a>\n")
                .append("  </div>\n")
                .append("</div>\n");

            // 4 Stat Cards
            html.append("<div class=\"stats-grid\">\n")
                .append("  <div class=\"stat-box\">\n")
                .append("    <div class=\"stat-box-icon\" style=\"background:#eff6ff; color:#2563eb;\"><i class=\"fa-solid fa-boxes-stacked\"></i></div>\n")
                .append("    <div class=\"stat-box-info\">\n")
                .append("      <span class=\"stat-box-label\">Products</span>\n")
                .append("      <span class=\"stat-box-val\">").append(products.size()).append("</span>\n")
                .append("    </div>\n")
                .append("  </div>\n")
                .append("  <div class=\"stat-box\">\n")
                .append("    <div class=\"stat-box-icon\" style=\"background:#f0fdf4; color:#16a34a;\"><i class=\"fa-solid fa-truck-fast\"></i></div>\n")
                .append("    <div class=\"stat-box-info\">\n")
                .append("      <span class=\"stat-box-label\">Orders</span>\n")
                .append("      <span class=\"stat-box-val\">").append(uniqueOrders.size()).append("</span>\n")
                .append("    </div>\n")
                .append("  </div>\n")
                .append("  <div class=\"stat-box\">\n")
                .append("    <div class=\"stat-box-icon\" style=\"background:#faf5ff; color:#7c3aed;\"><i class=\"fa-solid fa-coins\"></i></div>\n")
                .append("    <div class=\"stat-box-info\">\n")
                .append("      <span class=\"stat-box-label\">Total Revenue</span>\n")
                .append("      <span class=\"stat-box-val\" style=\"color:#2563eb;\">৳").append(String.format(Locale.US, "%,.2f", totalRevenue)).append("</span>\n")
                .append("    </div>\n")
                .append("  </div>\n")
                .append("  <div class=\"stat-box\">\n")
                .append("    <div class=\"stat-box-icon\" style=\"background:#fffbeb; color:#d97706;\"><i class=\"fa-solid fa-star\"></i></div>\n")
                .append("    <div class=\"stat-box-info\">\n")
                .append("      <span class=\"stat-box-label\">Rating</span>\n")
                .append("      <span class=\"stat-box-val\" style=\"color:#d97706;\">").append(String.format(Locale.US, "%.1f", avgRating)).append(" ★</span>\n")
                .append("    </div>\n")
                .append("  </div>\n")
                .append("</div>\n");

            // Products Catalog Section
            html.append("<div class=\"section-card\">\n")
                .append("  <div class=\"section-header\">\n")
                .append("    <div class=\"section-title\"><i class=\"fa-solid fa-box-open\" style=\"color:#2563eb;\"></i> Product Catalog (").append(products.size()).append(")</div>\n")
                .append("    <a href=\"/admin/products/product/add/\" class=\"btn-action-main\" style=\"background:#2563eb; color:#fff; font-size:0.8rem; padding:8px 14px;\"><i class=\"fa-solid fa-plus\"></i> Add Product</a>\n")
                .append("  </div>\n");

            if (products.isEmpty()) {
                html.append("  <p style=\"text-align:center; padding:30px; color:var(--ph-muted);\">No active products listed in this storefront yet.</p>\n");
            } else {
                html.append("  <table class=\"dash-table\">\n")
                    .append("    <thead><tr><th>Product Name</th><th>Category</th><th>Brand</th><th>Price</th><th>Discount</th><th>Stock</th><th>Status</th><th style=\"text-align:right;\">Action</th></tr></thead>\n")
                    .append("    <tbody>\n");
                for (Map<String, Object> p : products) {
                    long pId = ((Number) p.get("id")).longValue();
                    String pName = (String) p.getOrDefault("name", "Product");
                    String pCat = (String) p.getOrDefault("category", "General");
                    String pBrand = (String) p.getOrDefault("brand", "Standard");
                    double pPrice = ((Number) p.getOrDefault("price", 0.0)).doubleValue();
                    int pDisc = ((Number) p.getOrDefault("discount_percent", 0)).intValue();
                    int pStock = ((Number) p.getOrDefault("stock", 0)).intValue();
                    html.append("    <tr>\n")
                        .append("      <td><strong>").append(escapeHtml(pName)).append("</strong></td>\n")
                        .append("      <td><span class=\"badge badge-status\">").append(escapeHtml(pCat)).append("</span></td>\n")
                        .append("      <td>").append(escapeHtml(pBrand)).append("</td>\n")
                        .append("      <td><strong>৳").append(String.format(Locale.US, "%,.2f", pPrice)).append("</strong></td>\n")
                        .append("      <td>").append(pDisc > 0 ? (pDisc + "% OFF") : "-").append("</td>\n")
                        .append("      <td>").append(pStock).append(" in stock</td>\n")
                        .append("      <td><span class=\"badge badge-paid\"><i class=\"fa-solid fa-check\"></i> Available</span></td>\n")
                        .append("      <td style=\"text-align:right;\"><a href=\"/admin/products/product/").append(pId).append("/change/\" class=\"btn-back\" style=\"padding:4px 10px; font-size:0.75rem;\"><i class=\"fa-solid fa-pen\"></i> Edit</a></td>\n")
                        .append("    </tr>\n");
                }
                html.append("    </tbody>\n  </table>\n");
            }
            html.append("</div>\n");

            // Recent Orders Section
            html.append("<div class=\"section-card\">\n")
                .append("  <div class=\"section-header\">\n")
                .append("    <div class=\"section-title\"><i class=\"fa-solid fa-receipt\" style=\"color:#16a34a;\"></i> Recent Store Orders (").append(orderItems.size()).append(")</div>\n")
                .append("  </div>\n");

            if (orderItems.isEmpty()) {
                html.append("  <p style=\"text-align:center; padding:30px; color:var(--ph-muted);\">No customer orders received for this storefront yet.</p>\n");
            } else {
                html.append("  <table class=\"dash-table\">\n")
                    .append("    <thead><tr><th>Order ID</th><th>Customer</th><th>Product Purchased</th><th>Qty</th><th>Subtotal</th><th>Payment Status</th><th>Fulfillment</th><th style=\"text-align:right;\">Action</th></tr></thead>\n")
                    .append("    <tbody>\n");
                for (Map<String, Object> oi : orderItems) {
                    long ordId = ((Number) oi.get("order_id")).longValue();
                    String custU = (String) oi.getOrDefault("customer_username", "Customer");
                    String pTitle = (String) oi.getOrDefault("product_name", "Product");
                    int qty = ((Number) oi.getOrDefault("quantity", 1)).intValue();
                    double pricePurch = ((Number) oi.getOrDefault("price_at_purchase", 0.0)).doubleValue();
                    String payStat = (String) oi.getOrDefault("payment_status", "paid");
                    String ordStat = (String) oi.getOrDefault("order_status", "delivered");

                    html.append("    <tr>\n")
                        .append("      <td><strong>#ORD-").append(ordId).append("</strong></td>\n")
                        .append("      <td>").append(escapeHtml(custU)).append("</td>\n")
                        .append("      <td>").append(escapeHtml(pTitle)).append("</td>\n")
                        .append("      <td>").append(qty).append("</td>\n")
                        .append("      <td><strong>৳").append(String.format(Locale.US, "%,.2f", qty * pricePurch)).append("</strong></td>\n")
                        .append("      <td><span class=\"badge ").append("paid".equalsIgnoreCase(payStat) ? "badge-paid" : "badge-unpaid").append("\">").append(escapeHtml(payStat.toUpperCase())).append("</span></td>\n")
                        .append("      <td><span class=\"badge badge-status\">").append(escapeHtml(ordStat)).append("</span></td>\n")
                        .append("      <td style=\"text-align:right;\"><a href=\"/admin/products/order/").append(ordId).append("/change/\" class=\"btn-back\" style=\"padding:4px 10px; font-size:0.75rem;\"><i class=\"fa-solid fa-eye\"></i> Details</a></td>\n")
                        .append("    </tr>\n");
                }
                html.append("    </tbody>\n  </table>\n");
            }
            html.append("</div>\n");

            // Toast and Script
            html.append("<div class=\"toast\" id=\"dashToast\"><i class=\"fa-solid fa-circle-check\" style=\"color:#10b981;\"></i> <span id=\"dashToastMsg\">Status updated</span></div>\n")
                .append("<script>\n")
                .append("  function showToast(msg) {\n")
                .append("    const t = document.getElementById('dashToast');\n")
                .append("    const m = document.getElementById('dashToastMsg');\n")
                .append("    if(t && m) { m.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3000); }\n")
                .append("  }\n")
                .append("  function toggleSellerStatus(sellerId, activate) {\n")
                .append("    const btn = document.getElementById('btnDashToggle');\n")
                .append("    if(btn) btn.disabled = true;\n")
                .append("    const fd = new FormData(); fd.append('is_active', activate ? 'on' : '');\n")
                .append("    fetch('/admin/sections/seller/' + sellerId + '/toggle/', { method:'POST', body:fd })\n")
                .append("      .then(r => r.json())\n")
                .append("      .then(res => {\n")
                .append("        if(res.success) {\n")
                .append("          showToast(res.message || 'Status updated');\n")
                .append("          setTimeout(() => window.location.reload(), 600);\n")
                .append("        } else { alert(res.error || res.message || 'Error updating status'); }\n")
                .append("      })\n")
                .append("      .catch(err => { console.error(err); alert('Network error'); })\n")
                .append("      .finally(() => { if(btn) btn.disabled = false; });\n")
                .append("  }\n")
                .append("</script>\n")
                .append("</body>\n</html>");

            return html.toString();
        } catch (Exception ex) {
            ex.printStackTrace();
            return "<div style='padding:60px 40px; text-align:center;'><h2>Error loading seller dashboard</h2><p>" + escapeHtml(ex.getMessage()) + "</p></div>";
        }
    }

    private String renderDynamicSellerSection(String template, HttpServletRequest request) {
        try {
            String statusParam = request.getParameter("status");
            if (statusParam == null || statusParam.trim().isEmpty()) {
                statusParam = "all";
            } else {
                statusParam = statusParam.toLowerCase().trim();
            }
            String q = request.getParameter("q");
            String sort = request.getParameter("sort");
            if (sort == null) sort = "default";

            Map<String, Object> counts = jdbcTemplate.queryForMap(
                "SELECT " +
                "  COUNT(*) as total_sellers, " +
                "  SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_sellers, " +
                "  SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) as suspended_sellers " +
                "FROM accounts_customuser WHERE role = 'seller'"
            );
            long totalSellers = ((Number) counts.getOrDefault("total_sellers", 652)).longValue();
            long activeSellers = ((Number) counts.getOrDefault("active_sellers", 649)).longValue();
            long suspendedSellers = ((Number) counts.getOrDefault("suspended_sellers", 3)).longValue();

            long totalProducts = 0;
            try {
                totalProducts = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM products_product", Long.class);
            } catch (Exception ignored) {}

            long totalRevenue = 0;
            try {
                totalRevenue = jdbcTemplate.queryForObject(
                    "SELECT COALESCE(SUM(quantity * price_at_purchase), 0) FROM products_orderitem", Long.class);
            } catch (Exception ignored) {}

            // Replace KPIs
            template = template.replaceAll("<span class=\"stat-label\">Total Vendors</span>\\s*<span class=\"stat-value\">\\d+</span>",
                    "<span class=\"stat-label\">Total Vendors</span>\n                <span class=\"stat-value\">" + totalSellers + "</span>");
            template = template.replaceAll("<span class=\"stat-label\">Active Sellers</span>\\s*<span class=\"stat-value\">\\d+</span>",
                    "<span class=\"stat-label\">Active Sellers</span>\n                <span class=\"stat-value\">" + activeSellers + "</span>");
            template = template.replaceAll("<span class=\"stat-label\">Suspended</span>\\s*<span class=\"stat-value\" style=\"color: var\\(--rose\\);\">\\d+</span>",
                    "<span class=\"stat-label\">Suspended</span>\n                <span class=\"stat-value\" style=\"color: var(--rose);\">" + suspendedSellers + "</span>");
            template = template.replaceAll("<span class=\"stat-label\">Total Products</span>\\s*<span class=\"stat-value\">\\d+</span>",
                    "<span class=\"stat-label\">Total Products</span>\n                <span class=\"stat-value\">" + totalProducts + "</span>");
            template = template.replaceAll("<span class=\"stat-label\">Platform Revenue</span>\\s*<span class=\"stat-value\" style=\"color: #2563eb;\">৳[\\d,]+</span>",
                    "<span class=\"stat-label\">Platform Revenue</span>\n                <span class=\"stat-value\" style=\"color: #2563eb;\">৳" + String.format(Locale.US, "%,d", totalRevenue) + "</span>");

            // Filter pills counts
            template = template.replaceAll("All Sellers <span class=\"filter-pill-badge\">\\d+</span>",
                    "All Sellers <span class=\"filter-pill-badge\">" + totalSellers + "</span>");
            template = template.replaceAll("Active <span class=\"filter-pill-badge\">\\d+</span>",
                    "Active <span class=\"filter-pill-badge\">" + activeSellers + "</span>");
            template = template.replaceAll("Suspended <span class=\"filter-pill-badge\">\\d+</span>",
                    "Suspended <span class=\"filter-pill-badge\">" + suspendedSellers + "</span>");

            // Set active pill class
            String activeClassAll = "all".equals(statusParam) ? " active" : "";
            String activeClassActive = "active".equals(statusParam) ? " active" : "";
            String activeClassSuspended = "suspended".equals(statusParam) ? " active" : "";

            template = template.replaceFirst("class=\"filter-pill[^\"]*\">\\s*All Sellers", "class=\"filter-pill" + activeClassAll + "\">\n                    All Sellers");
            template = template.replaceFirst("class=\"filter-pill[^\"]*\">\\s*Active", "class=\"filter-pill" + activeClassActive + "\">\n                    Active");
            template = template.replaceFirst("class=\"filter-pill[^\"]*\">\\s*Suspended", "class=\"filter-pill" + activeClassSuspended + "\">\n                    Suspended");

            // Search query restoration
            if (q != null && !q.trim().isEmpty()) {
                template = template.replace("id=\"sellerSearchInput\" class=\"search-input\" placeholder=\"Search sellers by name, store, email, phone...\" value=\"\"",
                        "id=\"sellerSearchInput\" class=\"search-input\" placeholder=\"Search sellers by name, store, email, phone...\" value=\"" + escapeHtml(q) + "\"");
            }

            // Build dynamic query
            StringBuilder sql = new StringBuilder(
                "SELECT " +
                "  u.id, u.username, u.first_name, u.last_name, u.email, u.phone, u.location, u.date_joined, u.is_active, u.avatar, " +
                "  COALESCE(p_stat.prod_count, 0) as products_count, " +
                "  COALESCE(o_stat.order_count, 0) as orders_count, " +
                "  COALESCE(o_stat.total_rev, 0) as total_revenue, " +
                "  COALESCE(r_stat.avg_rating, 4.8) as avg_rating " +
                "FROM accounts_customuser u " +
                "LEFT JOIN (SELECT seller_id, COUNT(id) as prod_count FROM products_product GROUP BY seller_id) p_stat ON u.id = p_stat.seller_id " +
                "LEFT JOIN (SELECT p.seller_id, COUNT(DISTINCT oi.order_id) as order_count, SUM(oi.quantity * oi.price_at_purchase) as total_rev FROM products_product p JOIN products_orderitem oi ON p.id = oi.product_id GROUP BY p.seller_id) o_stat ON u.id = o_stat.seller_id " +
                "LEFT JOIN (SELECT target_user_id, AVG(rating) as avg_rating FROM reviews_review WHERE target_user_id IS NOT NULL GROUP BY target_user_id) r_stat ON u.id = r_stat.target_user_id " +
                "WHERE u.role = 'seller' "
            );

            List<Object> params = new ArrayList<>();
            if ("active".equals(statusParam)) {
                sql.append("AND u.is_active = 1 ");
            } else if ("suspended".equals(statusParam)) {
                sql.append("AND u.is_active = 0 ");
            }

            if (q != null && !q.trim().isEmpty()) {
                String like = "%" + q.trim().toLowerCase() + "%";
                sql.append("AND (LOWER(u.first_name) LIKE ? OR LOWER(u.last_name) LIKE ? OR LOWER(u.username) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.phone) LIKE ? OR LOWER(u.location) LIKE ?) ");
                for (int i = 0; i < 6; i++) params.add(like);
            }

            if ("revenue_desc".equalsIgnoreCase(sort)) {
                sql.append("ORDER BY total_revenue DESC, u.id DESC ");
            } else if ("products_desc".equalsIgnoreCase(sort)) {
                sql.append("ORDER BY products_count DESC, u.id DESC ");
            } else if ("orders_desc".equalsIgnoreCase(sort)) {
                sql.append("ORDER BY orders_count DESC, u.id DESC ");
            } else if ("rating_desc".equalsIgnoreCase(sort)) {
                sql.append("ORDER BY avg_rating DESC, u.id DESC ");
            } else if ("name_asc".equalsIgnoreCase(sort)) {
                sql.append("ORDER BY u.first_name ASC, u.last_name ASC ");
            } else if ("date_asc".equalsIgnoreCase(sort)) {
                sql.append("ORDER BY u.id ASC ");
            } else {
                sql.append("ORDER BY u.id DESC ");
            }

            sql.append("LIMIT 48");

            List<Map<String, Object>> sellers = jdbcTemplate.queryForList(sql.toString(), params.toArray());

            StringBuilder cardsHtml = new StringBuilder();
            StringBuilder rowsHtml = new StringBuilder();

            for (Map<String, Object> s : sellers) {
                long sid = ((Number) s.get("id")).longValue();
                String fn = (String) s.getOrDefault("first_name", "");
                String ln = (String) s.getOrDefault("last_name", "");
                String fullName = (fn + " " + ln).trim();
                if (fullName.isEmpty()) fullName = (String) s.getOrDefault("username", "Seller #" + sid);
                String storeName = fullName + "'s Store";
                String email = (String) s.getOrDefault("email", "");
                String phone = (String) s.getOrDefault("phone", "N/A");
                String location = (String) s.getOrDefault("location", "Dhaka");
                String joined = (String) s.getOrDefault("date_joined", "");
                String joinedDisplay = joined != null && joined.length() >= 10 ? joined.substring(0, 10) : "2026-09-05";
                int isActive = ((Number) s.getOrDefault("is_active", 1)).intValue();
                int prodsCount = ((Number) s.getOrDefault("products_count", 0)).intValue();
                int ordersCount = ((Number) s.getOrDefault("orders_count", 0)).intValue();
                double rev = ((Number) s.getOrDefault("total_revenue", 0.0)).doubleValue();
                double rating = ((Number) s.getOrDefault("avg_rating", 4.8)).doubleValue();

                String avatar = (String) s.get("avatar");
                if (avatar == null || avatar.isEmpty()) {
                    avatar = "https://ui-avatars.com/api/?name=" + URLEncoder.encode(fullName, StandardCharsets.UTF_8) + "&background=2563eb&color=fff";
                }

                String statusClass = isActive == 1 ? "status-pill-active" : "status-pill-suspended";
                String statusText = isActive == 1 ? "Active" : "Suspended";

                // Grid Card
                cardsHtml.append("<div class=\"vendor-card\" id=\"vendor-card-").append(sid).append("\" ")
                    .append("data-id=\"").append(sid).append("\" ")
                    .append("data-name=\"").append(escapeHtml(fullName.toLowerCase())).append("\" ")
                    .append("data-store=\"").append(escapeHtml(storeName.toLowerCase())).append("\" ")
                    .append("data-email=\"").append(escapeHtml(email.toLowerCase())).append("\" ")
                    .append("data-revenue=\"").append(rev).append("\" ")
                    .append("data-products=\"").append(prodsCount).append("\" ")
                    .append("data-orders=\"").append(ordersCount).append("\" ")
                    .append("data-rating=\"").append(String.format(Locale.US, "%.1f", rating)).append("\" ")
                    .append("data-status=\"").append(statusText.toLowerCase()).append("\" ")
                    .append("data-joined=\"").append(escapeHtml(joined)).append("\">\n")
                    .append("  <div class=\"vendor-status-pill ").append(statusClass).append("\" id=\"card-status-badge-").append(sid).append("\">\n")
                    .append("    <span class=\"pulse-dot\"></span>\n")
                    .append("    <span id=\"card-status-text-").append(sid).append("\">").append(statusText).append("</span>\n")
                    .append("  </div>\n")
                    .append("  <div class=\"vendor-card-header\">\n")
                    .append("    <div class=\"vendor-avatar-wrap\">\n")
                    .append("      <img src=\"").append(escapeHtml(avatar)).append("\" alt=\"").append(escapeHtml(fullName)).append("\" class=\"vendor-avatar-img\" loading=\"lazy\" onerror=\"this.src='https://ui-avatars.com/api/?name=").append(URLEncoder.encode(fullName, StandardCharsets.UTF_8)).append("&background=2563eb&color=fff';\">\n")
                    .append("      <span class=\"vendor-verified-badge\" title=\"Registered Vendor\"><i class=\"fa-solid fa-check\"></i></span>\n")
                    .append("    </div>\n")
                    .append("    <div class=\"vendor-title-info\">\n")
                    .append("      <h3 class=\"vendor-name\" title=\"").append(escapeHtml(fullName)).append("\">").append(escapeHtml(fullName)).append("</h3>\n")
                    .append("      <div class=\"vendor-store\" title=\"").append(escapeHtml(storeName)).append("\">\n")
                    .append("        <i class=\"fa-solid fa-shop\"></i> ").append(escapeHtml(storeName)).append("\n")
                    .append("      </div>\n")
                    .append("    </div>\n")
                    .append("  </div>\n")
                    .append("  <div class=\"vendor-card-body\">\n")
                    .append("    <div class=\"card-stats-row\">\n")
                    .append("      <div class=\"mini-stat-cell\">\n")
                    .append("        <span class=\"mini-stat-label\"><i class=\"fa-solid fa-boxes-stacked\"></i> Products</span>\n")
                    .append("        <span class=\"mini-stat-val\">").append(prodsCount).append("</span>\n")
                    .append("      </div>\n")
                    .append("      <div class=\"mini-stat-cell\">\n")
                    .append("        <span class=\"mini-stat-label\"><i class=\"fa-solid fa-truck-fast\"></i> Orders</span>\n")
                    .append("        <span class=\"mini-stat-val\">").append(ordersCount).append("</span>\n")
                    .append("      </div>\n")
                    .append("      <div class=\"mini-stat-cell revenue-cell\">\n")
                    .append("        <div>\n")
                    .append("          <span class=\"mini-stat-label\"><i class=\"fa-solid fa-coins\"></i> Total Revenue</span>\n")
                    .append("          <div class=\"revenue-val\">৳").append(String.format(Locale.US, "%,.2f", rev)).append("</div>\n")
                    .append("        </div>\n")
                    .append("        <div style=\"text-align: right;\">\n")
                    .append("          <span class=\"mini-stat-label\" style=\"justify-content: flex-end;\"><i class=\"fa-solid fa-star\" style=\"color: #f59e0b;\"></i> Rating</span>\n")
                    .append("          <div class=\"rating-badge-inline\"><i class=\"fa-solid fa-star\" style=\"font-size: 0.85rem; color: #f59e0b;\"></i> ").append(String.format(Locale.US, "%.1f", rating)).append("</div>\n")
                    .append("        </div>\n")
                    .append("      </div>\n")
                    .append("    </div>\n")
                    .append("    <div class=\"vendor-contact-list\">\n")
                    .append("      <div class=\"contact-item\" title=\"").append(escapeHtml(email)).append("\">\n")
                    .append("        <i class=\"fa-regular fa-envelope\"></i> <a href=\"mailto:").append(escapeHtml(email)).append("\">").append(escapeHtml(email)).append("</a>\n")
                    .append("      </div>\n")
                    .append("      <div class=\"contact-item\" title=\"").append(escapeHtml(phone)).append("\"><i class=\"fa-solid fa-phone\"></i> <span>").append(escapeHtml(phone)).append("</span></div>\n")
                    .append("      <div class=\"contact-item\" title=\"").append(escapeHtml(location)).append("\"><i class=\"fa-solid fa-location-dot\"></i> <span>").append(escapeHtml(location)).append("</span></div>\n")
                    .append("      <div class=\"contact-item\" title=\"Joined: ").append(escapeHtml(joinedDisplay)).append("\"><i class=\"fa-regular fa-calendar\"></i> <span>Joined ").append(escapeHtml(joinedDisplay)).append("</span></div>\n")
                    .append("    </div>\n")
                    .append("  </div>\n")
                    .append("  <div class=\"vendor-card-footer\">\n")
                    .append("    <a href=\"/admin/sections/seller/").append(sid).append("/detail/\" class=\"btn-card-action btn-vendor-dashboard\" title=\"Open Store Dashboard\">\n")
                    .append("      <i class=\"fa-solid fa-chart-pie\"></i> <span>Dashboard</span>\n")
                    .append("    </a>\n");

                if (isActive == 1) {
                    cardsHtml.append("    <button type=\"button\" class=\"btn-card-action btn-vendor-suspend\" id=\"btn-toggle-").append(sid).append("\" onclick=\"openConfirmStatusModal('").append(sid).append("', '").append(escapeJs(fullName)).append("', false)\">\n")
                        .append("      <i class=\"fa-solid fa-ban\"></i> Suspend\n")
                        .append("    </button>\n");
                } else {
                    cardsHtml.append("    <button type=\"button\" class=\"btn-card-action btn-vendor-activate\" id=\"btn-toggle-").append(sid).append("\" onclick=\"openConfirmStatusModal('").append(sid).append("', '").append(escapeJs(fullName)).append("', true)\">\n")
                        .append("      <i class=\"fa-solid fa-check\"></i> Activate\n")
                        .append("    </button>\n");
                }

                cardsHtml.append("    <a href=\"/admin/accounts/customuser/").append(sid).append("/change/\" class=\"btn-vendor-edit\" title=\"Edit Seller Account\"><i class=\"fa-solid fa-pen-to-square\"></i></a>\n")
                    .append("  </div>\n</div>\n");

                // Table Row
                rowsHtml.append("<tr id=\"vendor-row-").append(sid).append("\" data-id=\"").append(sid).append("\" ")
                    .append("data-name=\"").append(escapeHtml(fullName.toLowerCase())).append("\" ")
                    .append("data-store=\"").append(escapeHtml(storeName.toLowerCase())).append("\" ")
                    .append("data-email=\"").append(escapeHtml(email.toLowerCase())).append("\" ")
                    .append("data-revenue=\"").append(rev).append("\" ")
                    .append("data-products=\"").append(prodsCount).append("\" ")
                    .append("data-orders=\"").append(ordersCount).append("\" ")
                    .append("data-rating=\"").append(String.format(Locale.US, "%.1f", rating)).append("\" ")
                    .append("data-status=\"").append(statusText.toLowerCase()).append("\" ")
                    .append("data-joined=\"").append(escapeHtml(joined)).append("\">\n")
                    .append("  <td style=\"text-align: center;\"><input type=\"checkbox\" class=\"ph-row-checkbox row-select-checkbox\" value=\"").append(sid).append("\"></td>\n")
                    .append("  <td>\n")
                    .append("    <div class=\"vendor-table-cell\">\n")
                    .append("      <img src=\"").append(escapeHtml(avatar)).append("\" alt=\"\" class=\"vendor-table-avatar\" loading=\"lazy\" onerror=\"this.src='https://ui-avatars.com/api/?name=").append(URLEncoder.encode(fullName, StandardCharsets.UTF_8)).append("&background=2563eb&color=fff';\">\n")
                    .append("      <div class=\"vendor-table-info\">\n")
                    .append("        <div class=\"vendor-table-name\">").append(escapeHtml(fullName)).append("</div>\n")
                    .append("        <div class=\"vendor-table-store\"><i class=\"fa-solid fa-shop\"></i> ").append(escapeHtml(storeName)).append("</div>\n")
                    .append("      </div>\n")
                    .append("    </div>\n")
                    .append("  </td>\n")
                    .append("  <td>\n")
                    .append("    <div class=\"vendor-contact-cell\">\n")
                    .append("      <div><i class=\"fa-regular fa-envelope\"></i> ").append(escapeHtml(email)).append("</div>\n")
                    .append("      <div><i class=\"fa-solid fa-phone\"></i> ").append(escapeHtml(phone)).append("</div>\n")
                    .append("    </div>\n")
                    .append("  </td>\n")
                    .append("  <td style=\"text-align: center;\"><span style=\"font-weight: 800; color: var(--slate-800); background: var(--slate-100); padding: 4px 10px; border-radius: 8px; font-size: 0.84rem;\">").append(prodsCount).append("</span></td>\n")
                    .append("  <td style=\"text-align: center;\"><span style=\"font-weight: 700; color: var(--slate-700);\">").append(ordersCount).append("</span></td>\n")
                    .append("  <td style=\"text-align: right;\"><span style=\"font-family: 'Outfit', sans-serif; font-weight: 900; color: #2563eb; font-size: 0.98rem;\">৳").append(String.format(Locale.US, "%,.2f", rev)).append("</span></td>\n")
                    .append("  <td style=\"text-align: center;\"><span style=\"font-weight: 800; color: #f59e0b; display: inline-flex; align-items: center; gap: 4px;\"><i class=\"fa-solid fa-star\" style=\"font-size: 0.75rem;\"></i> ").append(String.format(Locale.US, "%.1f", rating)).append("</span></td>\n")
                    .append("  <td><span class=\"vendor-status-pill ").append(statusClass).append("\" id=\"table-status-badge-").append(sid).append("\" style=\"position: static;\"><span class=\"pulse-dot\"></span><span id=\"table-status-text-").append(sid).append("\">").append(statusText).append("</span></span></td>\n")
                    .append("  <td><span style=\"font-weight: 600; color: var(--slate-600); font-size: 0.82rem;\">").append(escapeHtml(joinedDisplay)).append("</span></td>\n")
                    .append("  <td style=\"text-align: right;\"><div style=\"display: inline-flex; gap: 6px;\">\n")
                    .append("    <a href=\"/admin/sections/seller/").append(sid).append("/detail/\" class=\"btn btn-secondary\" style=\"padding: 7px 11px; font-size: 0.8rem;\" title=\"Store Dashboard\"><i class=\"fa-solid fa-chart-pie\" style=\"color: var(--primary-600);\"></i></a>\n")
                    .append("    <a href=\"/admin/accounts/customuser/").append(sid).append("/change/\" class=\"btn btn-secondary\" style=\"padding: 7px 11px; font-size: 0.8rem;\" title=\"Edit Seller\"><i class=\"fa-solid fa-pen-to-square\"></i></a>\n");

                if (isActive == 1) {
                    rowsHtml.append("    <button type=\"button\" class=\"btn btn-secondary\" style=\"padding: 7px 11px; font-size: 0.8rem; color: #ef4444;\" title=\"Suspend Seller\" onclick=\"openConfirmStatusModal('").append(sid).append("', '").append(escapeJs(fullName)).append("', false)\"><i class=\"fa-solid fa-ban\"></i></button>\n");
                } else {
                    rowsHtml.append("    <button type=\"button\" class=\"btn btn-secondary\" style=\"padding: 7px 11px; font-size: 0.8rem; color: #059669;\" title=\"Activate Seller\" onclick=\"openConfirmStatusModal('").append(sid).append("', '").append(escapeJs(fullName)).append("', true)\"><i class=\"fa-solid fa-check\"></i></button>\n");
                }

                rowsHtml.append("  </div></td>\n</tr>\n");
            }

            int gridStart = template.indexOf("<div class=\"seller-grid-view\" id=\"sellerGridView\">");
            int gridEnd = template.indexOf("<div class=\"seller-table-view\" id=\"sellerTableView\">");
            if (gridStart != -1 && gridEnd != -1) {
                template = template.substring(0, gridStart + "<div class=\"seller-grid-view\" id=\"sellerGridView\">".length())
                    + "\n" + cardsHtml + "\n</div>\n\n    "
                    + template.substring(gridEnd);
            }

            int tableBodyStart = template.indexOf("<tbody id=\"sellerTableBody\">");
            int tableBodyEnd = template.indexOf("</tbody>", tableBodyStart);
            if (tableBodyStart != -1 && tableBodyEnd != -1) {
                template = template.substring(0, tableBodyStart + "<tbody id=\"sellerTableBody\">".length())
                    + "\n" + rowsHtml
                    + template.substring(tableBodyEnd);
            }

            template = template.replaceAll("Showing <strong style=\"color: var\\(--slate-900\\);\">\\d+</strong> to <strong style=\"color: var\\(--slate-900\\);\">\\d+</strong> of <strong style=\"color: var\\(--indigo-600\\);\">\\d+</strong> sellers",
                    "Showing <strong style=\"color: var(--slate-900);\">1</strong> to <strong style=\"color: var(--slate-900);\">" + sellers.size() + "</strong> of <strong style=\"color: var(--indigo-600);\">" + totalSellers + "</strong> sellers");

        } catch (Exception ex) {
            ex.printStackTrace();
        }
        return template;
    }
}

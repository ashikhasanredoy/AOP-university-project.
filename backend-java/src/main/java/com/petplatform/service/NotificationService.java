package com.petplatform.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
public class NotificationService {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    public void notifyUser(Long recipientId, String type, String title, String message,
                           Long relatedObjectId, String relatedObjectType, String actionUrl) {
        if (recipientId == null || recipientId <= 0) return;
        try {
            String safeType = (type != null && !type.isBlank()) ? type : "system";
            String safeTitle = (title != null && !title.isBlank()) ? title : "Notification";
            String safeMsg = message != null ? message : "";
            String safeRelType = relatedObjectType != null ? relatedObjectType : "";
            String safeUrl = actionUrl != null ? actionUrl : "/dashboard";
            String now = Instant.now().toString();
            jdbcTemplate.update("""
                INSERT INTO notifications_notification
                (notification_type, title, message, is_read, related_object_id, related_object_type, action_url, created_at, recipient_id)
                VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?)
                """, safeType, safeTitle, safeMsg, relatedObjectId, safeRelType, safeUrl, now, recipientId);
        } catch (Exception ignored) {
        }
    }

    public int notifyByRoleOrAll(String roleFilter, String title, String message, String actionUrl) {
        List<Map<String, Object>> users;
        if (roleFilter == null || roleFilter.isBlank() || "all".equalsIgnoreCase(roleFilter)) {
            users = jdbcTemplate.queryForList("SELECT id FROM accounts_customuser WHERE is_active = 1");
        } else {
            users = jdbcTemplate.queryForList(
                    "SELECT id FROM accounts_customuser WHERE is_active = 1 AND lower(role) = ?",
                    roleFilter.trim().toLowerCase());
        }
        int count = 0;
        for (Map<String, Object> u : users) {
            if (u.get("id") instanceof Number n) {
                notifyUser(n.longValue(), "admin", title, message, null, "admin_broadcast", actionUrl);
                count++;
            }
        }
        return count;
    }
}

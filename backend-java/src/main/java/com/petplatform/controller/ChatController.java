package com.petplatform.controller;

import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private com.petplatform.service.NotificationService notificationService;

    @GetMapping({"/conversations", "/conversations/"})
    public ResponseEntity<?> getConversations(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Long userId = principal.getId();
        List<Map<String, Object>> convRows = jdbcTemplate.queryForList("""
            SELECT c.id, c.created_at, c.updated_at
            FROM chat_conversation c
            INNER JOIN chat_conversation_participants p ON p.conversation_id = c.id
            WHERE p.customuser_id = ?
            ORDER BY c.updated_at DESC, c.id DESC
            """, userId);

        List<Map<String, Object>> results = new ArrayList<>();
        for (Map<String, Object> c : convRows) {
            Long convId = ((Number) c.get("id")).longValue();
            results.add(buildConversationDto(convId, userId, c.get("created_at"), c.get("updated_at")));
        }
        return ResponseEntity.ok(results);
    }

    @GetMapping({"/conversations/find_or_create", "/conversations/find_or_create/"})
    public ResponseEntity<?> findOrCreateConversation(
            @RequestParam("user_id") Long targetUserId,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Long currentUserId = principal.getId();
        if (targetUserId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "user_id is required"));
        }

        // Find existing conversation containing both users
        List<Map<String, Object>> existing = jdbcTemplate.queryForList("""
            SELECT c.id, c.created_at, c.updated_at
            FROM chat_conversation c
            INNER JOIN chat_conversation_participants p1 ON p1.conversation_id = c.id AND p1.customuser_id = ?
            INNER JOIN chat_conversation_participants p2 ON p2.conversation_id = c.id AND p2.customuser_id = ?
            ORDER BY c.id DESC
            LIMIT 1
            """, currentUserId, targetUserId);

        Long convId;
        Object createdAt;
        Object updatedAt;
        if (!existing.isEmpty()) {
            convId = ((Number) existing.get(0).get("id")).longValue();
            createdAt = existing.get(0).get("created_at");
            updatedAt = existing.get(0).get("updated_at");
        } else {
            String now = Instant.now().toString();
            jdbcTemplate.update(
                    "INSERT INTO chat_conversation (created_at, updated_at) VALUES (?, ?)",
                    now, now);
            convId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
            jdbcTemplate.update(
                    "INSERT INTO chat_conversation_participants (conversation_id, customuser_id) VALUES (?, ?)",
                    convId, currentUserId);
            if (!Objects.equals(currentUserId, targetUserId)) {
                jdbcTemplate.update(
                        "INSERT INTO chat_conversation_participants (conversation_id, customuser_id) VALUES (?, ?)",
                        convId, targetUserId);
            }
            createdAt = now;
            updatedAt = now;
        }

        return ResponseEntity.ok(buildConversationDto(convId, currentUserId, createdAt, updatedAt));
    }

    @GetMapping({"/messages", "/messages/"})
    public ResponseEntity<?> getMessages(
            @RequestParam("conversation_id") Long conversationId,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT m.id, m.content, m.image, m.is_read, m.created_at, m.conversation_id, m.sender_id,
                   u.username AS sender_username, u.first_name, u.last_name, u.avatar AS sender_avatar
            FROM chat_message m
            LEFT JOIN accounts_customuser u ON m.sender_id = u.id
            WHERE m.conversation_id = ?
            ORDER BY m.id ASC
            """, conversationId);

        List<Map<String, Object>> results = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            Map<String, Object> msg = new LinkedHashMap<>();
            msg.put("id", r.get("id"));
            msg.put("content", r.get("content"));
            msg.put("image", r.get("image"));
            msg.put("is_read", r.get("is_read") != null && ((Number) r.get("is_read")).intValue() != 0);
            msg.put("created_at", r.get("created_at"));
            msg.put("conversation", r.get("conversation_id"));
            msg.put("conversation_id", r.get("conversation_id"));
            msg.put("sender", r.get("sender_id"));
            msg.put("sender_id", r.get("sender_id"));
            String fn = r.get("first_name") != null ? r.get("first_name").toString() : "";
            String ln = r.get("last_name") != null ? r.get("last_name").toString() : "";
            String full = (fn + " " + ln).trim();
            if (full.isEmpty()) full = r.get("sender_username") != null ? r.get("sender_username").toString() : "User";
            msg.put("sender_name", full);
            msg.put("sender_avatar", normalizeAvatar(r.get("sender_avatar")));
            results.add(msg);
        }
        return ResponseEntity.ok(results);
    }

    @PostMapping({"/messages", "/messages/"})
    public ResponseEntity<?> sendMessage(
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (body == null || body.get("conversation_id") == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "conversation_id is required"));
        }
        Long convId = Long.parseLong(body.get("conversation_id").toString());
        String content = body.get("content") != null ? body.get("content").toString().trim() : "";
        if (content.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Message content cannot be empty"));
        }
        String now = Instant.now().toString();
        jdbcTemplate.update("""
            INSERT INTO chat_message (content, is_read, created_at, conversation_id, sender_id, image)
            VALUES (?, 0, ?, ?, ?, NULL)
            """, content, now, convId, principal.getId());
        jdbcTemplate.update("UPDATE chat_conversation SET updated_at = ? WHERE id = ?", now, convId);
        Long msgId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);

        List<Map<String, Object>> uRows = jdbcTemplate.queryForList(
                "SELECT username, first_name, last_name, avatar FROM accounts_customuser WHERE id = ?",
                principal.getId());
        String senderName = "User";
        String senderAvatar = null;
        if (!uRows.isEmpty()) {
            Map<String, Object> u = uRows.get(0);
            String fn = u.get("first_name") != null ? u.get("first_name").toString() : "";
            String ln = u.get("last_name") != null ? u.get("last_name").toString() : "";
            senderName = (fn + " " + ln).trim();
            if (senderName.isEmpty()) senderName = u.get("username") != null ? u.get("username").toString() : "User";
            senderAvatar = normalizeAvatar(u.get("avatar"));
        }

        Map<String, Object> msg = new LinkedHashMap<>();
        msg.put("id", msgId);
        msg.put("content", content);
        msg.put("image", null);
        msg.put("is_read", false);
        msg.put("created_at", now);
        msg.put("conversation", convId);
        msg.put("conversation_id", convId);
        msg.put("sender", principal.getId());
        msg.put("sender_id", principal.getId());
        msg.put("sender_name", senderName);
        msg.put("sender_avatar", senderAvatar);
        return ResponseEntity.status(HttpStatus.CREATED).body(msg);
    }

    @PostMapping({"/messages/mark_as_read", "/messages/mark_as_read/"})
    public ResponseEntity<?> markAsRead(
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (body != null && body.get("conversation_id") != null) {
            Long convId = Long.parseLong(body.get("conversation_id").toString());
            jdbcTemplate.update(
                    "UPDATE chat_message SET is_read = 1 WHERE conversation_id = ? AND sender_id != ?",
                    convId, principal.getId());
        }
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @PostMapping({"/messages/upload_image", "/messages/upload_image/"})
    public ResponseEntity<?> uploadChatImage(
            @RequestParam("conversation_id") Long conversationId,
            @RequestParam("image") MultipartFile image,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            String ext = "jpg";
            String orig = image.getOriginalFilename();
            if (orig != null && orig.contains(".")) {
                ext = orig.substring(orig.lastIndexOf('.') + 1).toLowerCase();
            }
            String filename = "chat_" + conversationId + "_" + System.currentTimeMillis() + "." + ext;
            Path d1 = Path.of("uploads/chat");
            Path d2 = Path.of("../uploads/chat");
            Files.createDirectories(d1);
            try { Files.createDirectories(d2); } catch (Exception ignored) {}
            byte[] bytes = image.getBytes();
            Files.write(d1.resolve(filename), bytes);
            try { Files.write(d2.resolve(filename), bytes); } catch (Exception ignored) {}
            String url = "/uploads/chat/" + filename;
            String now = Instant.now().toString();
            jdbcTemplate.update("""
                INSERT INTO chat_message (content, is_read, created_at, conversation_id, sender_id, image)
                VALUES (?, 0, ?, ?, ?, ?)
                """, "", now, conversationId, principal.getId(), url);
            jdbcTemplate.update("UPDATE chat_conversation SET updated_at = ? WHERE id = ?", now, conversationId);
            Long msgId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "id", msgId,
                    "image", url,
                    "conversation_id", conversationId,
                    "sender", principal.getId(),
                    "created_at", now
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping({"/broadcast/broadcast", "/broadcast/broadcast/", "/broadcast", "/broadcast/"})
    public ResponseEntity<?> broadcastMessage(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        String content = body.get("message") != null ? body.get("message").toString().trim()
                : (body.get("content") != null ? body.get("content").toString().trim() : "");
        if (content.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Broadcast message cannot be empty"));
        }
        String title = body.get("title") != null && !body.get("title").toString().isBlank()
                ? body.get("title").toString().trim() : "Shelter Announcement";

        List<Long> targetIds = new ArrayList<>();
        Object rawIds = body.get("recipient_ids") != null ? body.get("recipient_ids")
                : (body.get("user_ids") != null ? body.get("user_ids") : body.get("recipients"));
        if (rawIds instanceof Collection<?> col) {
            for (Object item : col) {
                try {
                    long uid = Long.parseLong(item.toString().trim());
                    if (uid != principal.getId() && !targetIds.contains(uid)) targetIds.add(uid);
                } catch (Exception ignored) {}
            }
        }
        // If no explicit recipient IDs provided, broadcast to users who have booked or requested from this shelter
        if (targetIds.isEmpty()) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT DISTINCT b.user_id AS uid
                FROM bookings_booking b
                INNER JOIN shelters_shelter s ON b.shelter_id = s.id
                WHERE s.owner_id = ? AND b.user_id != ?
                """, principal.getId(), principal.getId());
            for (Map<String, Object> r : rows) {
                if (r.get("uid") instanceof Number n) targetIds.add(n.longValue());
            }
        }

        String now = Instant.now().toString();
        int sent = 0;
        for (Long targetId : targetIds) {
            try {
                // Find or create 1-on-1 conversation
                List<Long> existing = jdbcTemplate.queryForList("""
                    SELECT p1.conversation_id
                    FROM chat_conversation_participants p1
                    INNER JOIN chat_conversation_participants p2 ON p1.conversation_id = p2.conversation_id
                    WHERE p1.customuser_id = ? AND p2.customuser_id = ?
                    LIMIT 1
                    """, Long.class, principal.getId(), targetId);
                Long convId;
                if (!existing.isEmpty()) {
                    convId = existing.get(0);
                } else {
                    jdbcTemplate.update("INSERT INTO chat_conversation (created_at, updated_at) VALUES (?, ?)", now, now);
                    convId = jdbcTemplate.queryForObject("SELECT last_insert_rowid()", Long.class);
                    jdbcTemplate.update("INSERT INTO chat_conversation_participants (conversation_id, customuser_id) VALUES (?, ?)", convId, principal.getId());
                    jdbcTemplate.update("INSERT INTO chat_conversation_participants (conversation_id, customuser_id) VALUES (?, ?)", convId, targetId);
                }
                jdbcTemplate.update("""
                    INSERT INTO chat_message (content, is_read, created_at, conversation_id, sender_id, image)
                    VALUES (?, 0, ?, ?, ?, NULL)
                    """, content, now, convId, principal.getId());
                jdbcTemplate.update("UPDATE chat_conversation SET updated_at = ? WHERE id = ?", now, convId);
                notificationService.notifyUser(targetId, "shelter", title, content, convId, "broadcast", "/chat");
                sent++;
            } catch (Exception ignored) {}
        }

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "sent_count", sent,
                "recipient_count", targetIds.size(),
                "message", "Broadcast sent to " + sent + " recipient(s)"
        ));
    }

    private Map<String, Object> buildConversationDto(Long convId, Long currentUserId, Object createdAt, Object updatedAt) {
        List<Map<String, Object>> participants = jdbcTemplate.queryForList("""
            SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.avatar, u.role
            FROM chat_conversation_participants p
            INNER JOIN accounts_customuser u ON p.customuser_id = u.id
            WHERE p.conversation_id = ?
            """, convId);

        List<Map<String, Object>> formattedParticipants = new ArrayList<>();
        for (Map<String, Object> u : participants) {
            Map<String, Object> p = new LinkedHashMap<>(u);
            String fn = u.get("first_name") != null ? u.get("first_name").toString() : "";
            String ln = u.get("last_name") != null ? u.get("last_name").toString() : "";
            String full = (fn + " " + ln).trim();
            if (full.isEmpty()) full = u.get("username") != null ? u.get("username").toString() : "User";
            p.put("full_name", full);
            p.put("avatar", normalizeAvatar(u.get("avatar")));
            formattedParticipants.add(p);
        }

        List<Map<String, Object>> lastMsgs = jdbcTemplate.queryForList("""
            SELECT id, content, image, is_read, created_at, sender_id
            FROM chat_message
            WHERE conversation_id = ?
            ORDER BY id DESC
            LIMIT 1
            """, convId);
        Map<String, Object> lastMsg = lastMsgs.isEmpty() ? null : lastMsgs.get(0);

        Integer unread = jdbcTemplate.queryForObject("""
            SELECT count(*) FROM chat_message
            WHERE conversation_id = ? AND sender_id != ? AND is_read = 0
            """, Integer.class, convId, currentUserId);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", convId);
        dto.put("created_at", createdAt);
        dto.put("updated_at", updatedAt);
        dto.put("participants", formattedParticipants);
        dto.put("last_message", lastMsg);
        dto.put("unread_count", unread != null ? unread : 0);
        return dto;
    }

    private String normalizeAvatar(Object raw) {
        if (raw == null) return null;
        String s = raw.toString().trim();
        if (s.isEmpty()) return null;
        if (s.startsWith("http://") || s.startsWith("https://")) return s;
        String clean = s.startsWith("/") ? s.substring(1) : s;
        if (clean.startsWith("uploads/")) clean = clean.substring(8);
        if (Files.exists(Path.of("uploads", clean)) || Files.exists(Path.of("../uploads", clean))) {
            return "/uploads/" + clean;
        }
        return null;
    }
}

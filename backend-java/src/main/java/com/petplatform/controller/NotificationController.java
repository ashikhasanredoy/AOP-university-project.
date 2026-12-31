package com.petplatform.controller;

import com.petplatform.entity.Notification;
import com.petplatform.repository.NotificationRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    @Autowired
    private NotificationRepository notificationRepository;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getNotifications(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "page_size", defaultValue = "20") int pageSize,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        int pageIdx = Math.max(0, page - 1);
        var res = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(principal.getId(), PageRequest.of(pageIdx, pageSize));
        long unread = notificationRepository.countByRecipientIdAndIsReadFalse(principal.getId());

        return ResponseEntity.ok(Map.of(
                "count", res.getTotalElements(),
                "unread_count", unread,
                "results", res.getContent()
        ));
    }

    @PatchMapping({"/{id}/read", "/{id}/read/"})
    public ResponseEntity<?> markAsRead(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return notificationRepository.findById(id).map(n -> {
            n.setIsRead(true);
            return ResponseEntity.ok(notificationRepository.save(n));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping({"/mark_all_read", "/mark_all_read/"})
    public ResponseEntity<?> markAllAsRead(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        var list = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(principal.getId(), PageRequest.of(0, 500)).getContent();
        for (var n : list) {
            if (!Boolean.TRUE.equals(n.getIsRead())) {
                n.setIsRead(true);
                notificationRepository.save(n);
            }
        }
        return ResponseEntity.ok(Map.of("ok", true, "message", "All notifications marked as read"));
    }

    @DeleteMapping({"/{id}/delete", "/{id}/delete/", "/{id}", "/{id}/"})
    public ResponseEntity<?> deleteNotification(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return notificationRepository.findById(id).map(n -> {
            if (!Objects.equals(n.getRecipientId(), principal.getId()) && !"admin".equalsIgnoreCase(principal.getRole())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }
            notificationRepository.deleteById(id);
            return ResponseEntity.noContent().build();
        }).orElse(ResponseEntity.notFound().build());
    }
}

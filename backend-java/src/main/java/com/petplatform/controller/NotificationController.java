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
    public ResponseEntity<?> markAsRead(@PathVariable Long id) {
        return notificationRepository.findById(id).map(n -> {
            n.setIsRead(true);
            return ResponseEntity.ok(notificationRepository.save(n));
        }).orElse(ResponseEntity.notFound().build());
    }
}

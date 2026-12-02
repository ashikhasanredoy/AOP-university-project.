package com.petplatform.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "notifications_notification")
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String title;
    private String message;

    @Column(name = "notification_type")
    private String notificationType = "info";

    @Column(name = "is_read")
    private Boolean isRead = false;

    @Column(name = "related_object_id")
    private Long relatedObjectId;

    @Column(name = "related_object_type")
    private String relatedObjectType;

    @Column(name = "action_url")
    private String actionUrl;

    @Column(name = "created_at")
    private String createdAt;

    @Column(name = "recipient_id")
    private Long recipientId;

    public Notification() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public String getNotificationType() { return notificationType; }
    public void setNotificationType(String notificationType) { this.notificationType = notificationType; }
    public Boolean getIsRead() { return isRead; }
    public void setIsRead(Boolean isRead) { this.isRead = isRead; }
    public Long getRelatedObjectId() { return relatedObjectId; }
    public void setRelatedObjectId(Long relatedObjectId) { this.relatedObjectId = relatedObjectId; }
    public String getRelatedObjectType() { return relatedObjectType; }
    public void setRelatedObjectType(String relatedObjectType) { this.relatedObjectType = relatedObjectType; }
    public String getActionUrl() { return actionUrl; }
    public void setActionUrl(String actionUrl) { this.actionUrl = actionUrl; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public Long getRecipientId() { return recipientId; }
    public void setRecipientId(Long recipientId) { this.recipientId = recipientId; }
    public Long getUserId() { return recipientId; }
    public void setUserId(Long userId) { this.recipientId = userId; }
}

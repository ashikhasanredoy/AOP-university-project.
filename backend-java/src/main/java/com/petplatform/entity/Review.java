package com.petplatform.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "reviews_review")
public class Review {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Integer rating = 5;
    private String comment;

    @Column(name = "is_verified")
    private Boolean isVerified = true;

    @Column(name = "review_type")
    private String reviewType = "shelter";

    @Column(name = "created_at")
    private String createdAt;

    @Column(name = "updated_at")
    private String updatedAt;

    @Column(name = "shelter_id")
    private Long shelterId;

    @Column(name = "target_user_id")
    private Long targetUserId;

    @Column(name = "user_id")
    private Long userId;

    private String image;

    @Transient
    private Long doctorId;

    @Transient
    private Long productId;

    public Review() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Integer getRating() { return rating; }
    public void setRating(Integer rating) { this.rating = rating; }
    public String getComment() { return comment; }
    public void setComment(String comment) { this.comment = comment; }
    public Boolean getIsVerified() { return isVerified; }
    public void setIsVerified(Boolean isVerified) { this.isVerified = isVerified; }
    public String getReviewType() { return reviewType; }
    public void setReviewType(String reviewType) { this.reviewType = reviewType; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
    public Long getShelterId() { return shelterId; }
    public void setShelterId(Long shelterId) { this.shelterId = shelterId; }
    public Long getTargetUserId() { return targetUserId; }
    public void setTargetUserId(Long targetUserId) { this.targetUserId = targetUserId; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getImage() { return image; }
    public void setImage(String image) { this.image = image; }
    public Long getDoctorId() { return doctorId != null ? doctorId : targetUserId; }
    public void setDoctorId(Long doctorId) { this.doctorId = doctorId; this.targetUserId = doctorId; }
    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }
}

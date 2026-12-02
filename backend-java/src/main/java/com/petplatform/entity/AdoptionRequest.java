package com.petplatform.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "adoptions_adoptionrequest")
public class AdoptionRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String status = "pending";
    private String message;

    @Column(name = "owner_response")
    private String ownerResponse;

    @Column(name = "home_description")
    private String homeDescription;

    @Column(name = "experience_level")
    private String experienceLevel;

    @Column(name = "has_other_pets")
    private Boolean hasOtherPets = false;

    @Column(name = "has_children")
    private Boolean hasChildren = false;

    @Column(name = "created_at")
    private String createdAt;

    @Column(name = "updated_at")
    private String updatedAt;

    @Column(name = "pet_id")
    private Long petId;

    @Column(name = "requester_id")
    private Long requesterId;

    public AdoptionRequest() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public String getOwnerResponse() { return ownerResponse; }
    public void setOwnerResponse(String ownerResponse) { this.ownerResponse = ownerResponse; }
    public String getHomeDescription() { return homeDescription; }
    public void setHomeDescription(String homeDescription) { this.homeDescription = homeDescription; }
    public String getExperienceLevel() { return experienceLevel; }
    public void setExperienceLevel(String experienceLevel) { this.experienceLevel = experienceLevel; }
    public String getExperience() { return experienceLevel; }
    public void setExperience(String experience) { this.experienceLevel = experience; }
    public Boolean getHasOtherPets() { return hasOtherPets; }
    public void setHasOtherPets(Boolean hasOtherPets) { this.hasOtherPets = hasOtherPets; }
    public Boolean getHasChildren() { return hasChildren; }
    public void setHasChildren(Boolean hasChildren) { this.hasChildren = hasChildren; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
    public Long getPetId() { return petId; }
    public void setPetId(Long petId) { this.petId = petId; }
    public Long getRequesterId() { return requesterId; }
    public void setRequesterId(Long requesterId) { this.requesterId = requesterId; }
}

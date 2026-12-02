package com.petplatform.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "pets_pet")
public class Pet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(name = "pet_type", nullable = false)
    private String petType;

    private String breed;
    private Integer age;
    private String gender;
    private String color;

    @Column(name = "listing_type")
    private String listingType = "adoption";

    private Double price;
    private String location;
    private String description;
    private String photo;

    @Column(name = "is_vaccinated")
    private Boolean isVaccinated = false;

    @Column(name = "is_neutered")
    private Boolean isNeutered = false;

    @Column(name = "is_microchipped")
    private Boolean isMicrochipped = false;

    private String status = "available";

    @Column(name = "created_at")
    private String createdAt;

    @Column(name = "updated_at")
    private String updatedAt;

    @Column(name = "owner_id")
    private Long ownerId;

    @Column(nullable = false)
    private String currency = "BDT";

    @PrePersist
    public void onPrePersist() {
        String now = java.time.LocalDateTime.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
        if (createdAt == null || createdAt.isEmpty()) createdAt = now;
        if (updatedAt == null || updatedAt.isEmpty()) updatedAt = now;
        if (status == null) status = "available";
        if (listingType == null) listingType = "adoption";
        if (color == null) color = "";
        if (description == null) description = "";
        if (location == null) location = "";
        if (breed == null) breed = "";
        if (gender == null) gender = "unknown";
        if (age == null) age = 1;
        if (isVaccinated == null) isVaccinated = false;
        if (isNeutered == null) isNeutered = false;
        if (isMicrochipped == null) isMicrochipped = false;
        if (currency == null) currency = "BDT";
    }

    @PreUpdate
    public void onPreUpdate() {
        updatedAt = java.time.LocalDateTime.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
    }

    public Pet() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getPetType() { return petType; }
    public void setPetType(String petType) { this.petType = petType; }
    public String getBreed() { return breed; }
    public void setBreed(String breed) { this.breed = breed; }
    public Integer getAge() { return age; }
    public void setAge(Integer age) { this.age = age; }
    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }
    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }
    public String getListingType() { return listingType; }
    public void setListingType(String listingType) { this.listingType = listingType; }
    public Double getPrice() { return price; }
    public void setPrice(Double price) { this.price = price; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getPhoto() { return photo; }
    public void setPhoto(String photo) { this.photo = photo; }
    public Boolean getIsVaccinated() { return isVaccinated; }
    public void setIsVaccinated(Boolean vaccinated) { isVaccinated = vaccinated; }
    public Boolean getIsNeutered() { return isNeutered; }
    public void setIsNeutered(Boolean neutered) { isNeutered = neutered; }
    public Boolean getIsMicrochipped() { return isMicrochipped; }
    public void setIsMicrochipped(Boolean microchipped) { isMicrochipped = microchipped; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
    public Long getOwnerId() { return ownerId; }
    public void setOwnerId(Long ownerId) { this.ownerId = ownerId; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
}

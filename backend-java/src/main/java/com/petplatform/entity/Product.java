package com.petplatform.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "products_product")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    private String description;
    private Double price = 0.0;

    @Column(name = "discount_percent")
    private Integer discountPercent = 0;

    private String image;
    private Integer stock = 0;

    @Column(name = "created_at")
    private String createdAt;

    @Column(name = "updated_at")
    private String updatedAt;

    @Column(name = "seller_id")
    private Long sellerId;

    private String category = "Food";
    private String brand = "";

    @Column(name = "expiry_date")
    private String expiryDate;

    @Column(name = "production_date")
    private String productionDate;

    private String weight = "";

    @Column(name = "tax_percent")
    private Integer taxPercent = 0;

    @Column(name = "dominant_color")
    private String dominantColor;

    @Column(name = "is_featured")
    private Boolean isFeatured = false;

    @PrePersist
    public void onPrePersist() {
        String now = java.time.LocalDateTime.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
        if (createdAt == null || createdAt.isEmpty()) createdAt = now;
        if (updatedAt == null || updatedAt.isEmpty()) updatedAt = now;
        if (description == null) description = "";
        if (brand == null) brand = "";
        if (category == null) category = "Food";
        if (weight == null) weight = "";
        if (price == null) price = 0.0;
        if (stock == null) stock = 0;
        if (discountPercent == null) discountPercent = 0;
        if (taxPercent == null) taxPercent = 0;
        if (isFeatured == null) isFeatured = false;
        if (sellerId == null) sellerId = 1L;
    }

    @PreUpdate
    public void onPreUpdate() {
        updatedAt = java.time.LocalDateTime.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
    }

    public Product() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Double getPrice() { return price; }
    public void setPrice(Double price) { this.price = price; }
    public Integer getDiscountPercent() { return discountPercent; }
    public void setDiscountPercent(Integer discountPercent) { this.discountPercent = discountPercent; }
    public Double getDiscountPrice() {
        if (discountPercent != null && discountPercent > 0 && price != null) {
            return Math.round(price * (1.0 - (discountPercent / 100.0)) * 100.0) / 100.0;
        }
        return price != null ? price : 0.0;
    }

    @com.fasterxml.jackson.annotation.JsonProperty("final_price")
    public Double getFinalPrice() {
        return getDiscountPrice();
    }
    public String getImage() { return image; }
    public void setImage(String image) { this.image = image; }
    public Integer getStock() { return stock; }
    public void setStock(Integer stock) { this.stock = stock; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
    public Long getSellerId() { return sellerId; }
    public void setSellerId(Long sellerId) { this.sellerId = sellerId; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getBrand() { return brand; }
    public void setBrand(String brand) { this.brand = brand; }
    public String getExpiryDate() { return expiryDate; }
    public void setExpiryDate(String expiryDate) { this.expiryDate = expiryDate; }
    public String getProductionDate() { return productionDate; }
    public void setProductionDate(String productionDate) { this.productionDate = productionDate; }
    public String getWeight() { return weight; }
    public void setWeight(String weight) { this.weight = weight; }
    public Integer getTaxPercent() { return taxPercent; }
    public void setTaxPercent(Integer taxPercent) { this.taxPercent = taxPercent; }
    public String getDominantColor() { return dominantColor; }
    public void setDominantColor(String dominantColor) { this.dominantColor = dominantColor; }
    public Boolean getIsFeatured() { return isFeatured; }
    public void setIsFeatured(Boolean isFeatured) { this.isFeatured = isFeatured; }
}

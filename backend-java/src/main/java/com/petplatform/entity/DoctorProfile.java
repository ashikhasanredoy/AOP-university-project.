package com.petplatform.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "veterinary_doctorprofile")
public class DoctorProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "bvc_number")
    private String bvcNumber;

    @Column(name = "bvc_type")
    private String bvcType;

    @Column(name = "division_code")
    private String divisionCode;

    @Column(name = "is_bvc_verified")
    private Boolean isBvcVerified = false;

    @Column(name = "approval_status")
    private String approvalStatus = "approved";

    private String specialization;

    @Column(name = "years_experience")
    private Integer yearsExperience = 0;

    @Column(name = "consultation_fee")
    private Double consultationFee = 500.0;

    @Column(name = "emergency_fee")
    private Double emergencyFee = 1000.0;

    @Column(name = "clinic_name")
    private String clinicName;

    @Column(name = "clinic_address")
    private String clinicAddress;

    @Column(name = "created_at")
    private String createdAt;

    @Column(name = "updated_at")
    private String updatedAt;

    @Column(name = "user_id")
    private Long userId;

    public DoctorProfile() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getBvcNumber() { return bvcNumber; }
    public void setBvcNumber(String bvcNumber) { this.bvcNumber = bvcNumber; }
    public String getBvcType() { return bvcType; }
    public void setBvcType(String bvcType) { this.bvcType = bvcType; }
    public String getDivisionCode() { return divisionCode; }
    public void setDivisionCode(String divisionCode) { this.divisionCode = divisionCode; }
    public Boolean getIsBvcVerified() { return isBvcVerified; }
    public void setIsBvcVerified(Boolean isBvcVerified) { this.isBvcVerified = isBvcVerified; }
    public String getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(String approvalStatus) { this.approvalStatus = approvalStatus; }
    public String getSpecialization() { return specialization; }
    public void setSpecialization(String specialization) { this.specialization = specialization; }
    public Integer getYearsExperience() { return yearsExperience; }
    public void setYearsExperience(Integer yearsExperience) { this.yearsExperience = yearsExperience; }
    public Double getConsultationFee() { return consultationFee; }
    public void setConsultationFee(Double consultationFee) { this.consultationFee = consultationFee; }
    public Double getEmergencyFee() { return emergencyFee; }
    public void setEmergencyFee(Double emergencyFee) { this.emergencyFee = emergencyFee; }
    public String getClinicName() { return clinicName; }
    public void setClinicName(String clinicName) { this.clinicName = clinicName; }
    public String getClinicAddress() { return clinicAddress; }
    public void setClinicAddress(String clinicAddress) { this.clinicAddress = clinicAddress; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
}

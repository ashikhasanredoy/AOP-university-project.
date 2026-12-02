package com.petplatform.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "appointments_appointment")
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "pet_name")
    private String petName;

    private String symptoms;

    @Column(name = "appointment_date")
    private String appointmentDate;

    @Column(name = "time_slot")
    private String timeSlot;

    private String status = "scheduled";

    @Column(name = "created_at")
    private String createdAt;

    @Column(name = "updated_at")
    private String updatedAt;

    @Column(name = "doctor_id")
    private Long doctorId;

    @Column(name = "pet_owner_id")
    private Long petOwnerId;

    @Column(name = "prescription_id")
    private Long prescriptionId;

    @Column(name = "slot_id")
    private Long slotId;

    public Appointment() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getPetName() { return petName; }
    public void setPetName(String petName) { this.petName = petName; }
    public String getSymptoms() { return symptoms; }
    public void setSymptoms(String symptoms) { this.symptoms = symptoms; }
    public String getAppointmentDate() { return appointmentDate; }
    public void setAppointmentDate(String appointmentDate) { this.appointmentDate = appointmentDate; }
    public String getTimeSlot() { return timeSlot; }
    public void setTimeSlot(String timeSlot) { this.timeSlot = timeSlot; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
    public Long getDoctorId() { return doctorId; }
    public void setDoctorId(Long doctorId) { this.doctorId = doctorId; }
    public Long getPetOwnerId() { return petOwnerId; }
    public void setPetOwnerId(Long petOwnerId) { this.petOwnerId = petOwnerId; }
    public Long getUserId() { return petOwnerId; }
    public void setUserId(Long userId) { this.petOwnerId = userId; }
    public Long getPrescriptionId() { return prescriptionId; }
    public void setPrescriptionId(Long prescriptionId) { this.prescriptionId = prescriptionId; }
    public Long getSlotId() { return slotId; }
    public void setSlotId(Long slotId) { this.slotId = slotId; }
}

package com.petplatform.repository;

import com.petplatform.entity.Appointment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AppointmentRepository extends JpaRepository<Appointment, Long> {
    List<Appointment> findByPetOwnerId(Long petOwnerId);
    List<Appointment> findByDoctorId(Long doctorId);
    Page<Appointment> findByStatus(String status, Pageable pageable);
    long countByStatus(String status);
}

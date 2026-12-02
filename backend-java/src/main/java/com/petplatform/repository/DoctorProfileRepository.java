package com.petplatform.repository;

import com.petplatform.entity.DoctorProfile;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DoctorProfileRepository extends JpaRepository<DoctorProfile, Long> {
    Optional<DoctorProfile> findByUserId(Long userId);
    Page<DoctorProfile> findByApprovalStatus(String approvalStatus, Pageable pageable);
    long countByApprovalStatus(String approvalStatus);
}

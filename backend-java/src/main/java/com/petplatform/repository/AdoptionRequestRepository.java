package com.petplatform.repository;

import com.petplatform.entity.AdoptionRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AdoptionRequestRepository extends JpaRepository<AdoptionRequest, Long> {
    List<AdoptionRequest> findByRequesterId(Long requesterId);
    Page<AdoptionRequest> findByStatus(String status, Pageable pageable);
    long countByStatus(String status);
}

package com.petplatform.repository;

import com.petplatform.entity.Shelter;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ShelterRepository extends JpaRepository<Shelter, Long> {
    Optional<Shelter> findByOwnerId(Long ownerId);
    Page<Shelter> findByIsVerified(Boolean isVerified, Pageable pageable);
    long countByIsVerified(Boolean isVerified);
}

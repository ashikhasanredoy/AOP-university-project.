package com.petplatform.repository;

import com.petplatform.entity.Booking;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {
    Optional<Booking> findByTrackingId(String trackingId);
    List<Booking> findByUserId(Long userId);
    Page<Booking> findByStatus(String status, Pageable pageable);
    long countByStatus(String status);
}

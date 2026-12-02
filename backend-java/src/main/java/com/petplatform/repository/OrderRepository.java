package com.petplatform.repository;

import com.petplatform.entity.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    Optional<Order> findByCustomId(String customId);
    List<Order> findByUserId(Long userId);
    Page<Order> findByStatus(String status, Pageable pageable);
    long countByStatus(String status);
}

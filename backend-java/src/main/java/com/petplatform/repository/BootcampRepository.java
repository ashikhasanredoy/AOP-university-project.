package com.petplatform.repository;

import com.petplatform.entity.Bootcamp;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BootcampRepository extends JpaRepository<Bootcamp, Long> {
    List<Bootcamp> findByShelterId(Long shelterId);
    Page<Bootcamp> findByBootcampType(String bootcampType, Pageable pageable);
}

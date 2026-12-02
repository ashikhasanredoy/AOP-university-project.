package com.petplatform.repository;

import com.petplatform.entity.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Long> {
    List<Review> findByShelterId(Long shelterId);
    List<Review> findByUserId(Long userId);
    List<Review> findByTargetUserId(Long targetUserId);
    Page<Review> findByReviewType(String reviewType, Pageable pageable);
    long countByRatingGreaterThanEqual(Integer rating);
}

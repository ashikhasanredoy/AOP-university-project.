package com.petplatform.controller;

import com.petplatform.entity.Review;
import com.petplatform.repository.ReviewRepository;
import com.petplatform.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    @Autowired
    private ReviewRepository reviewRepository;

    @GetMapping({"", "/"})
    public ResponseEntity<?> getReviews() {
        return ResponseEntity.ok(reviewRepository.findAll());
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> createReview(@RequestBody Review review, @AuthenticationPrincipal UserPrincipal principal) {
        if (principal != null) review.setUserId(principal.getId());
        review.setCreatedAt(Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(reviewRepository.save(review));
    }
}

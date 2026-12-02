package com.petplatform.repository;

import com.petplatform.entity.Pet;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PetRepository extends JpaRepository<Pet, Long> {
    List<Pet> findByOwnerId(Long ownerId);
    Page<Pet> findByStatus(String status, Pageable pageable);
    
    @Query("SELECT p FROM Pet p WHERE " +
           "(:petType IS NULL OR :petType = '' OR LOWER(p.petType) = LOWER(:petType)) AND " +
           "(:status IS NULL OR :status = '' OR LOWER(p.status) = LOWER(:status)) AND " +
           "(:search IS NULL OR :search = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(p.breed) LIKE LOWER(CONCAT('%', :search, '%')))")
    Page<Pet> filterPets(@Param("petType") String petType, @Param("status") String status, @Param("search") String search, Pageable pageable);

    @Query("SELECT LOWER(p.petType), COUNT(p) FROM Pet p WHERE LOWER(p.status) = 'available' GROUP BY LOWER(p.petType)")
    List<Object[]> countAvailableByPetType();

    @Query("SELECT DISTINCT p.location FROM Pet p WHERE p.location IS NOT NULL AND p.location != '' ORDER BY p.location ASC")
    List<String> findDistinctLocations();

    long countByStatus(String status);
    long countByStatusIgnoreCaseIn(List<String> statuses);
}

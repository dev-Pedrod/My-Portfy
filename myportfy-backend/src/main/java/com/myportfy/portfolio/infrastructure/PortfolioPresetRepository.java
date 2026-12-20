package com.myportfy.portfolio.infrastructure;

import com.myportfy.portfolio.domain.PortfolioPreset;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PortfolioPresetRepository extends JpaRepository<PortfolioPreset, Long> {
    List<PortfolioPreset> findByOwnerIdOrderByNameAsc(Long ownerId);
    Optional<PortfolioPreset> findByIdAndOwnerId(Long id, Long ownerId);
    long countByOwnerId(Long ownerId);
}

package com.myportfy.portfolio.infrastructure;

import com.myportfy.portfolio.domain.PortfolioPreset;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PortfolioPresetRepository extends JpaRepository<PortfolioPreset, Long> {
    List<PortfolioPreset> findByOwnerIdOrderByNameAsc(Long ownerId);

    Optional<PortfolioPreset> findByIdAndOwnerId(Long id, Long ownerId);

    Optional<PortfolioPreset> findByPublicIdAndOwnerId(java.util.UUID publicId, Long ownerId);

    long countByOwnerId(Long ownerId);
}

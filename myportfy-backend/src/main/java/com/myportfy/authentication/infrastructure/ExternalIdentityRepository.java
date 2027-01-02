package com.myportfy.authentication.infrastructure;

import com.myportfy.authentication.domain.ExternalIdentity;
import com.myportfy.authentication.domain.ExternalProvider;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ExternalIdentityRepository extends JpaRepository<ExternalIdentity, Long> {

    Optional<ExternalIdentity> findByProviderAndProviderUserId(ExternalProvider provider, String providerUserId);

    Optional<ExternalIdentity> findByUserIdAndProvider(Long userId, ExternalProvider provider);

    List<ExternalIdentity> findAllByUserIdOrderByCreatedAtAsc(Long userId);

    long countByUserId(Long userId);

    void deleteByUserIdAndProvider(Long userId, ExternalProvider provider);
}

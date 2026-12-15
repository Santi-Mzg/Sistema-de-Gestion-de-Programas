package com.santimaszong.Sistema_de_Gestion_de_Programas.repositories;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.PasswordTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.TokenType;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PasswordTokenRepository extends JpaRepository<PasswordTokenEntity, Long> {
    Optional<PasswordTokenEntity> findByTokenHash(String tokenHash);

    @Query("select t.user.id from PasswordTokenEntity t where t.tokenHash = :hash")
    Optional<Long> findUserIdByTokenHash(@Param("hash") String hash);

    @Modifying
    @Query("update PasswordTokenEntity t set t.used = true where t.user.id = :userId and t.type = :type and t.used = false")
    int invalidateUnusedByUserIdAndType(@Param("userId") Long userId, @Param("type") TokenType type);

    void deleteByUserId(Long userId);
}
